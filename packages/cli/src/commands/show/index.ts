import type { Command } from "commander";
import { loadFormConfig, resolveFormPath } from "@zamdevio/gform-core";
import { lookupFromOpts } from "../../shared/helpers.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { getCliRunOptions } from "../../shared/run-options.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { renderFormShow } from "./render.js";

/**
 * Resolved form the engine would run — **not** artifact browse.
 * Artifacts stay on `run show` / `run sh`.
 * No-arg TTY picker lands with policy P1 (same phase as this command).
 */
export function registerShowCommand(program: Command): void {
  program
    .command("show")
    .description("Show resolved form config (options, pools, steps)")
    .argument("[form]", "Form name or YAML path (TTY picker coming — policy P1)")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .option("--json", "JSON output", false)
    .action(
      (form: string | undefined, opts: { formsDir?: string; json: boolean }) => {
        const timer = attachWallTimer();
        const startedMs = Date.now();
        try {
          if (!form?.trim()) {
            logger.err("missing form name or path");
            logger.tip(
              "Pass a form (gform show <form>). TTY form picker is next in policy P1 — until then: gform list",
            );
            listing.footer("show", "fail", timer.elapsedMs());
            process.exitCode = 1;
            return;
          }

          const run = getCliRunOptions();
          const lookup = lookupFromOpts(opts);
          const path = resolveFormPath(form, lookup);
          const config = loadFormConfig(path, lookup);

          if (opts.json || run.json) {
            const pretty = run.jsonPretty !== false;
            console.log(
              pretty
                ? JSON.stringify({ path, ...config }, null, 2)
                : JSON.stringify({ path, ...config }),
            );
            listing.footer("show", "ok", timer.elapsedMs());
            return;
          }

          renderFormShow(config, { path, startedMs });
        } finally {
          timer.dispose();
        }
      },
    );
}
