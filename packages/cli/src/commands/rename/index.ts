import type { Command } from "commander";
import { renameForm } from "@zamdevio/gform-core";
import { linkPath } from "../../shared/link/index.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerRenameCommand(program: Command): void {
  program
    .command("rename")
    .description("Rename a form YAML in the library and cwd ./forms twin (if any)")
    .argument("<from>", "Current form name")
    .argument("<to>", "New form name")
    .option("--force", "Overwrite destination if it exists", false)
    .action((from: string, to: string, opts: { force: boolean }) => {
      const timer = attachWallTimer();
      try {
        const result = renameForm({ from, to, force: opts.force });
        logger.success(`Renamed ${result.from} → ${result.to}`);
        for (const path of result.renamed) {
          console.log(`  ${linkPath(path)}`);
        }
        listing.footer("rename", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });
}
