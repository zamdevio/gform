import type { Command } from "commander";
import { restoreFormFromArtifact } from "@zamdevio/gform-core";
import { linkPath } from "../../shared/link/index.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { pickArtifactId } from "../../shared/pick/index.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerRestoreCommand(program: Command): void {
  program
    .command("restore")
    .description("Restore a form YAML from an artifact config snapshot")
    .argument("[id]", "Artifact id, prefix, or id/r01 (TTY picker if omitted)")
    .option("--save-as <name>", "Library basename (and YAML name:)")
    .option("--out <path>", "Write here instead of $GFORM_HOME/forms/<name>.yaml")
    .option("--force", "Overwrite existing destination", false)
    .action(
      async (
        id: string | undefined,
        opts: { saveAs?: string; out?: string; force: boolean },
      ) => {
        const timer = attachWallTimer();
        try {
          const resolved =
            id?.trim() ||
            (await pickArtifactId({
              usage:
                "Pass an artifact id (non-interactive). Example: gform restore <id>",
            }));
          const result = restoreFormFromArtifact({
            id: resolved,
            saveAs: opts.saveAs,
            outPath: opts.out,
            force: opts.force,
          });
          if (result.existed && opts.force) {
            logger.warn(`Overwrote existing form: ${linkPath(result.path)}`);
          }
          logger.success(`Restored ${result.name} → ${linkPath(result.path)}`);
          logger.info(`from artifact ${result.artifactId}`);
          if (result.sourcePath) {
            logger.info(`original source: ${linkPath(result.sourcePath)}`);
          }
          listing.footer("restore", "ok", timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );
}
