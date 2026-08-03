import type { Command } from "commander";
import { GformError, renameForm } from "@zamdevio/gform-core";
import { lookupFromOpts } from "../../shared/helpers.js";
import { linkPath } from "../../shared/link/index.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { pickFormName } from "../../shared/pick/index.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerRenameCommand(program: Command): void {
  program
    .command("rename")
    .description("Rename a form YAML in the library and cwd ./forms twin (if any)")
    .argument(
      "[from]",
      "Current form name (TTY picker if omitted; with one arg = new name)",
    )
    .argument("[to]", "New form name")
    .option("--force", "Overwrite destination if it exists", false)
    .action(
      async (
        fromRaw: string | undefined,
        toRaw: string | undefined,
        opts: { force: boolean },
      ) => {
        const timer = attachWallTimer();
        try {
          const lookup = lookupFromOpts({});
          let from = fromRaw?.trim() || undefined;
          let to = toRaw?.trim() || undefined;

          // One positional → treat as <to>, pick <from>.
          if (from && !to) {
            to = from;
            from = undefined;
          }

          from =
            from ||
            (await pickFormName(lookup, {
              usage:
                "Pass names (non-interactive). Example: gform rename <from> <to>",
            }));

          if (!to) {
            throw new GformError(
              "Pass the new form name. Example: gform rename <from> <to>",
            );
          }

          const result = renameForm({ from, to, force: opts.force });
          logger.success(`Renamed ${result.from} → ${result.to}`);
          for (const path of result.renamed) {
            console.log(`  ${linkPath(path)}`);
          }
          listing.footer("rename", "ok", timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );
}
