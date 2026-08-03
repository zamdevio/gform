import type { Command } from "commander";
import { loadFormConfig, resolveFormPath } from "@zamdevio/gform-core";
import { lookupFromOpts } from "../../shared/helpers.js";
import { listing } from "../../shared/listing/index.js";
import { pickFormName } from "../../shared/pick/index.js";
import { getCliRunOptions } from "../../shared/run-options.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { renderFormShow } from "./render.js";

/**
 * Resolved form the engine would run — **not** artifact browse.
 * Artifacts stay on `run show` / `run sh`.
 */
export function registerShowCommand(program: Command): void {
  program
    .command("show")
    .description("Show resolved form config (options, pools, steps)")
    .argument("[form]", "Form name or YAML path (TTY picker if omitted)")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .option("--json", "JSON output", false)
    .action(
      async (
        form: string | undefined,
        opts: { formsDir?: string; json: boolean },
      ) => {
        const timer = attachWallTimer();
        const startedMs = Date.now();
        try {
          const run = getCliRunOptions();
          const lookup = lookupFromOpts(opts);
          const name =
            form?.trim() ||
            (await pickFormName(lookup, {
              usage:
                "Pass a form name or path (non-interactive). Example: gform show <form>",
            }));
          const path = resolveFormPath(name, lookup);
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
