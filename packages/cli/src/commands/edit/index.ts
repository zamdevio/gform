import type { Command } from "commander";
import { editForm } from "../../edit/index.js";
import { isEditCancelled } from "../../edit/cancel.js";
import { lookupFromOpts } from "../../shared/helpers.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { forceShowCursor } from "../../shared/progress/terminal.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerEditCommand(program: Command): void {
  program
    .command("edit")
    .description("Open a form YAML in an editor, or interactively update answers")
    .argument("<form>", "Form name or YAML path")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .option("--editor <bin>", "Editor binary (cursor|code|nano|vim|…); else $EDITOR")
    .option("--ask", "Interactively update answer fields", false)
    .option("--print", "Print resolved path only", false)
    .action(
      async (
        form: string,
        opts: {
          formsDir?: string;
          editor?: string;
          ask: boolean;
          print: boolean;
        },
      ) => {
        const timer = attachWallTimer();
        try {
          const result = await editForm({
            target: form,
            ask: opts.ask,
            editor: opts.editor,
            print: opts.print,
            openAfterAsk: opts.ask && Boolean(opts.editor),
            lookup: lookupFromOpts(opts),
          });
          if (!opts.print) {
            listing.footer("edit", "ok", timer.elapsedMs());
          }
        } catch (error) {
          if (isEditCancelled(error)) {
            forceShowCursor();
            logger.warn(`edit cancelled (${error.signal})`);
            listing.footer("edit", "fail", timer.elapsedMs());
            process.exitCode = 1;
            return;
          }
          if (!opts.print) {
            listing.footer("edit", "error", timer.elapsedMs());
          }
          throw error;
        } finally {
          timer.dispose();
        }
      },
    );
}
