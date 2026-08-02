import type { Command } from "commander";
import { CLI_VERSION } from "../../shared/constants/update.js";
import { listing } from "../../shared/listing/index.js";
import { getCliRunOptions } from "../../shared/run-options.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import {
  fetchLatestPublishedVersion,
  isPublishedVersionNewer,
  printCurrentVersion,
  runVersionCheck,
  runVersionReset,
} from "../../shared/update/index.js";

export function registerVersionCommand(program: Command): void {
  program
    .command("version")
    .description("Show CLI version, or check npm for updates")
    .option("--check", "Fetch latest from npm (respects GFORM_NO_UPDATE_CHECK)", false)
    .option("--reset", "Clear cached update check under $GFORM_HOME/state", false)
    .option("--json", "JSON output", false)
    .action(async (opts: { check: boolean; reset: boolean; json: boolean }) => {
      const timer = attachWallTimer();
      try {
        const run = getCliRunOptions();
        const wantJson = opts.json || run.json;
        const pretty = run.jsonPretty !== false;

        if (opts.reset) {
          runVersionReset();
          if (wantJson) {
            console.log(
              pretty
                ? JSON.stringify({ ok: true, reset: true }, null, 2)
                : JSON.stringify({ ok: true, reset: true }),
            );
          }
          listing.footer("version", "ok", timer.elapsedMs());
          return;
        }

        if (opts.check) {
          if (wantJson) {
            const latest = await fetchLatestPublishedVersion();
            const payload = {
              current: CLI_VERSION,
              latest,
              updateAvailable:
                latest != null ? isPublishedVersionNewer(latest, CLI_VERSION) : false,
            };
            console.log(pretty ? JSON.stringify(payload, null, 2) : JSON.stringify(payload));
            listing.footer("version", "ok", timer.elapsedMs());
            return;
          }
          await runVersionCheck();
          listing.footer("version", "ok", timer.elapsedMs());
          return;
        }

        if (wantJson) {
          console.log(
            pretty
              ? JSON.stringify({ version: CLI_VERSION }, null, 2)
              : JSON.stringify({ version: CLI_VERSION }),
          );
          return;
        }
        printCurrentVersion();
        listing.footer("version", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });
}
