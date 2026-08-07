import type { Command } from "commander";
import {
  activateAuthProfile,
  createAuthProfile,
  deleteAuthProfile,
  getActiveAuthProfileName,
  listAuthProfiles,
  listBrowserTargets,
  parseBrowserOpenId,
  verifyAuthProfile,
  GformError,
} from "@zamdevio/gform-core";
import { logger } from "../../shared/logger/index.js";
import { confirmDestructive } from "../../shared/confirm.js";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkPath } from "../../shared/link/index.js";
import { input } from "../../shared/prompt.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { isPromptCancel } from "../../edit/cancel.js";
import { pickBrowserOpenId } from "../browsers/pick.js";
import { pickAuthProfile } from "./pick.js";
import { renderSessionInfo } from "./session-render.js";
import {
  formatVerifyDetailLine,
  formatVerifyStatus,
} from "./status.js";
export function registerAuthCommand(program: Command): void {
  const auth = program
    .command("auth")
    .description("Google session profiles")
    .allowUnknownOption(false);

  auth
    .command("create")
    .description("Sign in and save a named auth profile")
    .argument("[name]", "Profile name")
    .option("--url <url>", "Start URL")
    .option(
      "--open <id>",
      "Playwright launch browser for this create (chrome|brave|msedge|chromium|playwright)",
    )
    .option(
      "--default-browser",
      "Also open the login URL in the OS default browser (reference only; cookies do not transfer)",
      false,
    )
    .action(
      async (
        name: string | undefined,
        opts: {
          url?: string;
          open?: string;
          defaultBrowser?: boolean;
        },
      ) => {
        const timer = attachWallTimer();
        try {
        let profile = name?.trim();
        if (!profile) {
          try {
            profile = (
              await input({ message: "Profile name", default: "default" })
            ).trim();
          } catch (error) {
            if (isPromptCancel(error)) {
              listing.footer("auth create", "fail", timer.elapsedMs());
              return;
            }
            throw error;
          }
        }
        if (!profile) throw new GformError("Profile name required.");

        let openId = opts.open?.trim()
          ? parseBrowserOpenId(opts.open)
          : undefined;
        const tty = Boolean(process.stdin.isTTY && process.stdout.isTTY);
        if (openId) {
          const target = listBrowserTargets().find((t) => t.id === openId);
          if (target?.status === "missing") {
            if (!tty) {
              throw new GformError(
                `Browser "${openId}" not available on this host. Run: gform browsers list`,
              );
            }
            logger.warn(`Browser "${openId}" not found — pick another.`);
            openId = await pickBrowserOpenId("Select an available browser");
          } else if (target?.status === "found") {
            logger.warn(
              `Browser "${openId}" is only path-found (often fails on WSL→Windows). Prefer: gform browsers check ${openId}`,
            );
          }
        }

        const finishCreate = async (
          open: typeof openId,
          require: boolean,
        ): Promise<void> => {
          const result = await createAuthProfile({
            name: profile!,
            startUrl: opts.url,
            openId: open,
            requireOpenId: require,
            openDefaultBrowser: Boolean(opts.defaultBrowser),
          });
          renderSessionInfo(result.session, {
            profile: result.profile,
            savedStatus: "ok",
          });
          listing.footer("auth create", "ok", timer.elapsedMs());
          logger.tip(`Launched with open id=${result.openId}`);
          if (!result.activated) {
            logger.tip(`Activate with: gform auth activate ${result.profile}`);
          }
        };

        try {
          await finishCreate(openId, Boolean(opts.open?.trim()));
        } catch (error) {
          if (
            tty &&
            opts.open?.trim() &&
            error instanceof GformError &&
            /failed to launch|not found/i.test(error.message)
          ) {
            logger.err(error.message);
            logger.warn("Pick another launch target…");
            const retryId = await pickBrowserOpenId(
              "Select a browser that can launch",
            );
            await finishCreate(retryId, true);
            return;
          }
          throw error;
        }
        } finally {
          timer.dispose();
        }
      },
    );

  auth
    .command("activate")
    .description("Set the active auth profile for --auth runs")
    .argument("[name]", "Profile name")
    .action(async (name: string | undefined) => {
      const profiles = listAuthProfiles();
      const profile =
        name?.trim() || (await pickAuthProfile(profiles, "Activate profile"));
      if (!profile) return;
      activateAuthProfile(profile);
      const info = listAuthProfiles().find((p) => p.name === profile);
      logger.success(`Active auth profile → ${profile}`);
      if (info) {
        listing.meta({
          name: info.name,
          verifyStatus: info.lastVerifyStatus || "never",
          email: info.accountEmail || "(unknown)",
          verifiedOk: info.lastVerifiedAt || "never",
          lastAttempt: info.lastVerifyAt || "never",
        });
        if (info.lastVerifyStatus === "invalid") {
          logger.warn(
            `Profile is marked invalid — recreate before --auth runs: gform auth create ${profile}`,
          );
        } else if (info.lastVerifyStatus === "inconclusive") {
          logger.tip(`Last verify was inconclusive — retry: gform auth verify ${profile}`);
        } else if (!info.lastVerifiedAt) {
          logger.tip(`Never verified ok — run: gform auth verify ${profile}`);
        }
      }
    });

  auth
    .command("list")
    .description("List auth profiles")
    .option("--json", "JSON output", false)
    .action((opts: { json: boolean }) => {
      const timer = attachWallTimer();
      try {
      const run = getCliRunOptions();
      const profiles = listAuthProfiles();
      if (opts.json || run.json) {
        console.log(
          run.jsonPretty !== false
            ? JSON.stringify(profiles, null, 2)
            : JSON.stringify(profiles),
        );
        return;
      }
      if (!profiles.length) {
        logger.warn("No auth profiles. Run: gform auth create <name>");
        listing.footer("auth list", "fail", timer.elapsedMs());
        return;
      }
      const slice = applyListPolicy(profiles, listPolicyFromRun(run));
      const active = getActiveAuthProfileName();
      listing.meta({
        profiles: String(profiles.length),
        active: active ?? "(none)",
      });
      listing.blank();
      listing.section("Profiles");
      for (const p of slice.shown) {
        const mark = p.active ? style.ok("● active") : style.dim("○");
        const email = p.accountEmail
          ? style.white(p.accountEmail)
          : style.dim("(email unknown)");
        listing.bullet(
          `${style.bold(p.name)}  ${mark}  ${formatVerifyStatus(p.lastVerifyStatus)}  ${email}`,
        );
        listing.detail(
          [
            p.createdAt ? `created ${p.createdAt}` : null,
            formatVerifyDetailLine(p),
            p.storagePath ? linkPath(p.storagePath) : null,
          ]
            .filter(Boolean)
            .join(` ${style.dim("·")} `),
        );
      }
      listing.moreHidden(slice);
      listing.footer("auth list", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });

  auth
    .command("verify")
    .description("Check that a profile session still looks signed-in")
    .argument("[name]", "Profile name (TTY picker if omitted)")
    .option("--headless", "Run check without a browser window", false)
    .action(async (name: string | undefined, opts: { headless: boolean }) => {
      const timer = attachWallTimer();
      try {
      const profiles = listAuthProfiles();
      const profile =
        name?.trim() ||
        (await pickAuthProfile(profiles, "Verify profile", {
          default: getActiveAuthProfileName() ?? undefined,
        }));
      if (!profile) {
        listing.footer("auth verify", "fail", timer.elapsedMs());
        return;
      }
      logger.info(`Verifying auth profile "${profile}"…`);
      const result = await verifyAuthProfile({
        profile,
        headed: !opts.headless,
      });
      const savedStatus = result.ok
        ? "ok"
        : result.inconclusive
          ? "inconclusive"
          : "invalid";
      renderSessionInfo(result.session, {
        profile: result.profile,
        duplicateOf: result.duplicateOf,
        savedStatus,
      });
      if (result.ok) {
        logger.success(`${result.profile}: ${result.detail}`);
        if (result.duplicateOf) {
          logger.warn(
            `Duplicate account also in profile "${result.duplicateOf}" — consider deleting one.`,
          );
        }
        listing.footer("auth verify", "ok", timer.elapsedMs());
      } else if (result.inconclusive) {
        logger.warn(`${result.profile}: ${result.detail}`);
        logger.tip(
          `Meta → ${formatVerifyStatus("inconclusive")} (not logout). Retry when the network is stable.`,
        );
        listing.footer("auth verify", "fail", timer.elapsedMs());
        process.exitCode = 1;
      } else {
        logger.err(`${result.profile}: ${result.detail}`);
        logger.warn(
          `Meta → ${formatVerifyStatus("invalid")}. Recreate: gform auth delete ${result.profile} --yes && gform auth create ${result.profile}`,
        );
        listing.footer("auth verify", "fail", timer.elapsedMs());
        process.exitCode = 1;
      }
      } finally {
        timer.dispose();
      }
    });

  auth
    .command("view")
    .description("Show profile metadata (no secrets)")
    .argument("[name]", "Profile name (TTY picker if omitted)")
    .option("--json", "JSON output", false)
    .action(async (name: string | undefined, opts: { json: boolean }) => {
      const timer = attachWallTimer();
      try {
        const run = getCliRunOptions();
        const profiles = listAuthProfiles();
        const profile =
          name?.trim() ||
          (await pickAuthProfile(profiles, "Show profile", {
            default: getActiveAuthProfileName() ?? undefined,
          }));
        const info = profiles.find((p) => p.name === profile);
        if (!info) throw new GformError(`Auth profile not found: ${profile}`);
        if (opts.json || run.json) {
          console.log(
            run.jsonPretty !== false
              ? JSON.stringify(info, null, 2)
              : JSON.stringify(info),
          );
          listing.footer("auth view", "ok", timer.elapsedMs());
          return;
        }
        listing.section("Profile");
        listing.meta({
          name: info.name,
          active: info.active ? "yes" : "no",
          email: info.accountEmail || "(unknown)",
          label: info.accountLabel || undefined,
          created: info.createdAt || "-",
          updated: info.updatedAt || "-",
          storage: info.storagePath,
        });
        listing.blank();
        listing.section("Verify (saved)");
        listing.bullet(formatVerifyStatus(info.lastVerifyStatus));
        listing.meta({
          verifiedOk: info.lastVerifiedAt || "never",
          lastAttempt: info.lastVerifyAt || "never",
          detail: info.lastVerifyDetail || undefined,
        });
        if (info.lastVerifyStatus === "invalid") {
          logger.warn(
            `Marked invalid — recreate: gform auth delete ${info.name} --yes && gform auth create ${info.name}`,
          );
        } else if (info.lastVerifyStatus === "inconclusive") {
          logger.tip(
            `Last attempt inconclusive — retry: gform auth verify ${info.name}`,
          );
        } else if (!info.lastVerifiedAt) {
          logger.tip(`Never verified ok — run: gform auth verify ${info.name}`);
        }
        listing.footer("auth view", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });

  auth
    .command("delete")
    .description("Delete an auth profile")
    .argument("[name]", "Profile name")
    .option("--yes", "Skip confirm (required non-TTY / CI)", false)
    .action(async (name: string | undefined, opts: { yes: boolean }) => {
      const timer = attachWallTimer();
      try {
        const profile =
          name?.trim() ||
          (await pickAuthProfile(listAuthProfiles(), "Delete profile"));
        if (!profile) {
          listing.footer("auth delete", "fail", timer.elapsedMs());
          return;
        }
        const ok = await confirmDestructive({
          message: `Delete auth profile "${profile}"?`,
          yes: opts.yes,
        });
        if (!ok) {
          logger.warn("Aborted.");
          process.exitCode = 1;
          listing.footer("auth delete", "fail", timer.elapsedMs());
          return;
        }
        deleteAuthProfile(profile);
        logger.success(`Deleted auth profile "${profile}"`);
        listing.footer("auth delete", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });

  // Parent with no subcommand → rich Commander help (banner via preAction).
  auth.action(() => {
    auth.outputHelp();
  });
}
