import type { Command } from "commander";
import { editForm } from "../../edit/index.js";
import { isEditCancelled } from "../../edit/cancel.js";
import { lookupFromOpts } from "../../shared/helpers.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { isPickCancelled, pickFormName } from "../../shared/pick/index.js";
import { forceShowCursor } from "../../shared/progress/terminal.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerEditCommand(program: Command): void {
  program
    .command("edit")
    .description("Open a form YAML in an editor, or interactively update answers")
    .argument("[form]", "Form name or YAML path (TTY picker if omitted)")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .option("--editor <bin>", "Editor binary (cursor|code|nano|vim|…); else $EDITOR")
    .option("--ask", "Interactively update answer fields", false)
    .option("--print", "Print resolved path only", false)
    .action(
      async (
        form: string | undefined,
        opts: {
          formsDir?: string;
          editor?: string;
          ask: boolean;
          print: boolean;
        },
      ) => {
        const timer = attachWallTimer();
        try {
          const lookup = lookupFromOpts(opts);
          const target =
            form?.trim() ||
            (await pickFormName(lookup, {
              usage:
                "Pass a form name or path (non-interactive). Example: gform edit <form>",
            }));
          await editForm({
            target,
            ask: opts.ask,
            editor: opts.editor,
            print: opts.print,
            openAfterAsk: opts.ask && Boolean(opts.editor),
            lookup,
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
          // Pick Esc → runCli prints message then fail footer (timer last).
          if (isPickCancelled(error)) throw error;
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
