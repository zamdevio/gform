import type { Command } from "commander";
import { addFormToLibrary } from "@zamdevio/gform-core";
import { linkPath } from "../../shared/link/index.js";
import { logger } from "../../shared/logger/index.js";
import { lookupFromOpts } from "../../shared/helpers.js";

export function registerAddCommand(program: Command): void {
  program
    .command("add")
    .description("Validate and install a form YAML into the global library")
    .argument("<source>", "Form name or path to YAML")
    .option("--save-as <name>", "Library basename to save as")
    .option("--force", "Overwrite existing library form", false)
    .option("--forms-dir <dir>", "Override forms lookup root for source name")
    .action(
      (source: string, opts: { saveAs?: string; force: boolean; formsDir?: string }) => {
        const result = addFormToLibrary({
          source,
          saveAs: opts.saveAs,
          force: opts.force,
          lookup: lookupFromOpts(opts),
        });
        logger.success(`Added ${result.name} → ${linkPath(result.path)}`);
      },
    );
}
