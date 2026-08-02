import type { Command } from "commander";
import { loadFormConfig, inspectFormUrl } from "@zamdevio/gform-core";
import { lookupFromOpts } from "../../shared/helpers.js";
import { getCliRunOptions } from "../../shared/run-options.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { renderInspection } from "./render.js";

export function registerInspectCommand(program: Command): void {
  program
    .command("inspect")
    .description("Fetch public form metadata + risk flags")
    .argument("<target>", "Form name, YAML path, or Google Form URL")
    .option("--forms-dir <dir>", "Override forms library root")
    .option("--json", "JSON output", false)
    .action(async (target: string, opts: { formsDir?: string; json: boolean }) => {
      const timer = attachWallTimer();
      try {
        const run = getCliRunOptions();
        const url = /^https?:\/\//i.test(target)
          ? target
          : loadFormConfig(target, lookupFromOpts(opts)).url;
        const inspection = await inspectFormUrl(url);
        if (opts.json || run.json) {
          console.log(
            run.jsonPretty !== false
              ? JSON.stringify(inspection, null, 2)
              : JSON.stringify(inspection),
          );
          return;
        }
        renderInspection(inspection, timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });
}
