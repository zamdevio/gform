import type { Command } from "commander";
import {
  BROWSER_OPEN_IDS,
  clearDefaultBrowserId,
  detectHost,
  getBrowserSetupPlan,
  getDefaultBrowserFile,
  getDefaultBrowserId,
  listBrowserSetupPlans,
  listBrowserTargets,
  parseBrowserOpenId,
  probeBrowser,
  setDefaultBrowserId,
} from "@zamdevio/gform-core";
import { confirmDestructive } from "../../shared/confirm.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { style } from "../../shared/style.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { pickBrowserOpenId } from "./pick.js";
import {
  renderBrowserDefault,
  renderBrowserProbe,
  renderBrowserSetupCatalog,
  renderBrowserSetupPlan,
  renderBrowsersList,
} from "./render.js";
import { executeBrowserSetup } from "./setup-run.js";

function idsHelp(): string {
  return BROWSER_OPEN_IDS.join(" | ");
}

export function registerBrowsersCommand(program: Command): void {
  const browsers = program
    .command("browsers")
    .description("Discover, probe, and set the default Playwright launch browser")
    .allowUnknownOption(false);

  browsers
    .command("list")
    .description("List launch targets for this host (paths, ready, default)")
    .option("--json", "JSON output", false)
    .action((opts: { json: boolean }) => {
      const timer = attachWallTimer();
      try {
        const targets = listBrowserTargets();
        if (opts.json) {
          console.log(
            JSON.stringify(
              {
                host: detectHost(),
                default: getDefaultBrowserId(),
                targets,
              },
              null,
              2,
            ),
          );
          return;
        }
        renderBrowsersList(targets, timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });

  const check = browsers
    .command("check")
    .alias("test")
    .description("Headless launch+close smoke test for a browser id")
    .argument("[id]", `Browser id (${idsHelp()})`)
    .action(async (idRaw: string | undefined) => {
      let id = idRaw?.trim()
        ? parseBrowserOpenId(idRaw)
        : await pickBrowserOpenId("Which browser to check?");
      logger.info(`Probing ${style.bold(id)} on host=${detectHost()}…`);
      const result = await probeBrowser(id);
      if (result.ok) {
        logger.success(`Launch ok · ${result.label} · ${result.durationMs}ms`);
      } else {
        logger.err(`Launch failed · ${result.label}`);
      }
      renderBrowserProbe(result);
      if (!result.ok) {
        process.exitCode = 1;
      }
    });

  // Keep commander happy if someone runs `browsers test` as nested — alias covers it.
  void check;

  browsers
    .command("default")
    .description("Show or set the default browser for auth create")
    .argument("[id]", `Browser id (${idsHelp()})`)
    .option("--clear", "Clear saved default (back to auto discovery)", false)
    .option("--pick", "Interactive picker to set default (TTY)", false)
    .option("--json", "JSON output", false)
    .action(
      async (
        idRaw: string | undefined,
        opts: { clear: boolean; pick: boolean; json: boolean },
      ) => {
        if (opts.clear) {
          const had = clearDefaultBrowserId();
          if (opts.json) {
            console.log(JSON.stringify({ cleared: had, default: null }, null, 2));
            return;
          }
          renderBrowserDefault({ id: null, cleared: true });
          if (!had) logger.warn("No default was set.");
          else logger.success("Cleared browsers default.");
          return;
        }

        if (!idRaw?.trim() && !opts.pick) {
          const file = getDefaultBrowserFile();
          if (opts.json) {
            console.log(JSON.stringify({ default: file }, null, 2));
            return;
          }
          renderBrowserDefault({
            id: file?.id ?? null,
            updatedAt: file?.updatedAt,
          });
          if (!file) {
            logger.tip(`Set: gform browsers default <id>  or  gform browsers default --pick`);
          } else {
            logger.tip("Override for one create: gform auth create --open <id>");
          }
          return;
        }

        const id = idRaw?.trim()
          ? parseBrowserOpenId(idRaw)
          : await pickBrowserOpenId("Set default browser for auth create");
        const target = listBrowserTargets().find((t) => t.id === id);
        if (target && !target.available && id !== "playwright") {
          logger.warn(
            `${id} looks missing on this host — saving anyway. Run: gform browsers check ${id}`,
          );
        }
        const saved = setDefaultBrowserId(id);
        if (opts.json) {
          console.log(JSON.stringify({ default: saved }, null, 2));
          return;
        }
        renderBrowserDefault({ id: saved.id, updatedAt: saved.updatedAt });
        logger.success(`Default browser → ${saved.id}`);
        logger.tip("auth create will use this automatically (override with --open).");
      },
    );

  browsers
    .command("setup")
    .description(
      "Show host-aware setup catalog, or install/guide a browser id",
    )
    .argument("[id]", `Browser id (${idsHelp()}) — omit to list setup catalog`)
    .option("--yes", "Skip confirm when running install steps", false)
    .option(
      "--force",
      "Re-run install even when status is already ready",
      false,
    )
    .option(
      "--print-only",
      "Show plan/commands only (never run install)",
      false,
    )
    .option("--json", "JSON output", false)
    .action(
      async (
        idRaw: string | undefined,
        opts: { yes: boolean; force: boolean; printOnly: boolean; json: boolean },
      ) => {
        if (!idRaw?.trim()) {
          const plans = listBrowserSetupPlans(undefined, undefined, {
            force: opts.force,
          });
          if (opts.json) {
            console.log(
              JSON.stringify(
                { host: detectHost(), plans },
                null,
                2,
              ),
            );
            return;
          }
          renderBrowserSetupCatalog(plans);
          return;
        }

        const id = parseBrowserOpenId(idRaw);
        const plan = getBrowserSetupPlan(id, undefined, undefined, {
          force: opts.force,
        });
        if (opts.json) {
          console.log(JSON.stringify({ plan }, null, 2));
          return;
        }

        renderBrowserSetupPlan(plan);

        if (plan.action === "noop-ready") {
          listing.blank();
          listing.summary(plan.headline);
          if (plan.suggestDefault) {
            logger.tip(`Set default: gform browsers default ${plan.id}`);
          }
          logger.tip("Already ready — pass --force to reinstall.");
          listing.footer(`browsers setup ${id}`, "ok");
          return;
        }

        if (plan.action === "unsupported") {
          listing.blank();
          listing.summary(plan.headline);
          listing.footer(`browsers setup ${id}`, "fail");
          process.exitCode = 1;
          return;
        }

        if (plan.action === "manual" || opts.printOnly || !plan.commands.length) {
          listing.blank();
          listing.summary(
            plan.action === "manual"
              ? "Manual setup — follow the notes above, then: gform browsers list"
              : "Print-only — commands listed above",
          );
          listing.footer(`browsers setup ${id}`, "ok");
          return;
        }

        const ok = await confirmDestructive({
          message: `Run install steps for ${plan.id} on host=${plan.host}?`,
          yes: opts.yes,
        });
        if (!ok) {
          logger.warn("Aborted. Re-run with --yes to install non-interactively.");
          listing.footer(`browsers setup ${id}`, "fail");
          process.exitCode = 1;
          return;
        }

        const result = await executeBrowserSetup(plan);
        if (!result.ok) {
          listing.footer(`browsers setup ${id}`, "fail");
          process.exitCode = 1;
          return;
        }

        logger.success(`Setup finished for ${plan.id}`);
        const after = listBrowserTargets().find((t) => t.id === plan.id);
        listing.blank();
        listing.meta({
          id: plan.id,
          status: after?.status ?? "?",
          path: after?.executablePath,
        });
        if (after?.status === "ready" && plan.suggestDefault) {
          logger.tip(`Set default: gform browsers default ${plan.id}`);
        } else if (plan.id !== "playwright") {
          logger.tip("Re-check: gform browsers check " + plan.id);
        }
        listing.footer(`browsers setup ${id}`, "ok");
      },
    );

  // Parent with no subcommand → rich Commander help (same as auth).
  browsers.action(() => {
    browsers.outputHelp();
  });
}
