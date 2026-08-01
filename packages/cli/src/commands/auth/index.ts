import type { Command } from "commander";
import { input } from "@inquirer/prompts";
import {
  activateAuthProfile,
  createAuthProfile,
  deleteAuthProfile,
  getActiveAuthProfileName,
  listAuthProfiles,
  verifyAuthProfile,
  GformError,
} from "@zamdevio/gform-core";
import { logger } from "../../shared/logger/index.js";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";
import { isPromptCancel } from "../../edit/cancel.js";
import { pickAuthProfile } from "./pick.js";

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
      "--system-browser",
      "Also open the login URL in the OS default browser (reference only)",
      false,
    )
    .action(
      async (
        name: string | undefined,
        opts: { url?: string; systemBrowser?: boolean },
      ) => {
        let profile = name?.trim();
        if (!profile) {
          try {
            profile = (
              await input({ message: "Profile name", default: "default" })
            ).trim();
          } catch (error) {
            if (isPromptCancel(error)) return;
            throw error;
          }
        }
        if (!profile) throw new GformError("Profile name required.");
        const result = await createAuthProfile({
          name: profile,
          startUrl: opts.url,
          openSystemBrowser: Boolean(opts.systemBrowser),
        });
        if (!result.activated) {
          logger.tip(`Activate with: gform auth activate ${result.profile}`);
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
      logger.success(`Active auth profile → ${profile}`);
    });

  auth
    .command("list")
    .description("List auth profiles")
    .option("--json", "JSON output", false)
    .action((opts: { json: boolean }) => {
      const started = Date.now();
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
        listing.bullet(`${style.bold(p.name)}  ${mark}`);
        listing.detail(
          [
            p.createdAt ? `created ${p.createdAt}` : null,
            p.lastVerifiedAt ? `verified ${p.lastVerifiedAt}` : "never verified",
            p.storagePath,
          ]
            .filter(Boolean)
            .join(` ${style.dim("·")} `),
        );
      }
      listing.moreHidden(slice);
      listing.footer("auth list", "ok", Date.now() - started);
    });

  auth
    .command("verify")
    .description("Check that a profile session still looks signed-in")
    .argument("[name]", "Profile name (default: active)")
    .option("--headless", "Run check without a browser window", false)
    .action(async (name: string | undefined, opts: { headless: boolean }) => {
      let profile = name?.trim();
      if (!profile) {
        profile = getActiveAuthProfileName() ?? undefined;
        if (!profile) {
          profile = await pickAuthProfile(listAuthProfiles(), "Verify profile");
        }
      }
      if (!profile) return;
      logger.info(`Verifying auth profile "${profile}"…`);
      const result = await verifyAuthProfile({
        profile,
        headed: !opts.headless,
      });
      if (result.ok) {
        logger.success(`${result.profile}: ${result.detail}`);
      } else {
        logger.error(`${result.profile}: ${result.detail}`);
        process.exitCode = 1;
      }
    });

  auth
    .command("show")
    .description("Show profile metadata (no secrets)")
    .argument("[name]", "Profile name (default: active)")
    .option("--json", "JSON output", false)
    .action(async (name: string | undefined, opts: { json: boolean }) => {
      const run = getCliRunOptions();
      let profile = name?.trim() || getActiveAuthProfileName() || undefined;
      if (!profile) {
        profile = await pickAuthProfile(listAuthProfiles(), "Show profile");
      }
      if (!profile) return;
      const info = listAuthProfiles().find((p) => p.name === profile);
      if (!info) throw new GformError(`Auth profile not found: ${profile}`);
      if (opts.json || run.json) {
        console.log(
          run.jsonPretty !== false ? JSON.stringify(info, null, 2) : JSON.stringify(info),
        );
        return;
      }
      listing.meta({
        name: info.name,
        active: info.active ? "yes" : "no",
        created: info.createdAt || "-",
        updated: info.updatedAt || "-",
        verified: info.lastVerifiedAt || "never",
        storage: info.storagePath,
      });
      listing.footer("auth show", "ok");
    });

  auth
    .command("delete")
    .description("Delete an auth profile")
    .argument("[name]", "Profile name")
    .option("--yes", "Confirm deletion", false)
    .action(async (name: string | undefined, opts: { yes: boolean }) => {
      const profile =
        name?.trim() ||
        (await pickAuthProfile(listAuthProfiles(), "Delete profile"));
      if (!profile) return;
      if (!opts.yes) {
        logger.warn(`Pass --yes to delete auth profile "${profile}".`);
        process.exitCode = 1;
        return;
      }
      deleteAuthProfile(profile);
      logger.success(`Deleted auth profile "${profile}"`);
    });

  // Parent with no subcommand → rich Commander help (banner via preAction).
  auth.action(() => {
    auth.outputHelp();
  });
}
