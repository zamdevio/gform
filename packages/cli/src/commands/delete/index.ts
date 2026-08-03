import type { Command } from "commander";
import {
  deleteAllLibraryForms,
  deleteLibraryForm,
  getGformHome,
  previewLibraryForms,
} from "@zamdevio/gform-core";
import { confirmDestructive } from "../../shared/confirm.js";
import { lookupFromOpts } from "../../shared/helpers.js";
import { listing } from "../../shared/listing/index.js";
import { linkPath } from "../../shared/link/index.js";
import { logger } from "../../shared/logger/index.js";
import { pickFormName } from "../../shared/pick/index.js";
import { style } from "../../shared/style.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerDeleteCommand(program: Command): void {
  program
    .command("delete")
    .description("Delete form YAML(s) from the global library only")
    .argument(
      "[target]",
      "Form name, 'all', or omit for TTY form picker",
    )
    .option("--yes", "Skip confirm (required non-TTY / CI)", false)
    .action(async (target: string | undefined, opts: { yes: boolean }) => {
      const timer = attachWallTimer();
      try {
        const resolved =
          target?.trim() ||
          (await pickFormName(lookupFromOpts({}), {
            usage:
              "Pass a form name or 'all' (non-interactive). Example: gform delete <form>",
          }));

        if (resolved === "all") {
          const preview = previewLibraryForms();
          listing.meta({
            library: linkPath(`${getGformHome()}/forms`),
            forms: String(preview.length),
          });
          listing.blank();
          listing.section("Forms");
          if (!preview.length) {
            listing.bullet(style.dim("(none)"));
          } else {
            for (const row of preview) {
              listing.bullet(
                `${style.bold(row.name)}  ${style.white(`${row.steps} steps`)} ${style.dim("·")} ${style.dim(String(row.bytes))}B`,
              );
              listing.detail(linkPath(row.path));
            }
          }
          listing.blank();
          listing.summary("Would delete all library forms (cwd ./forms untouched)");

          const ok = await confirmDestructive({
            message: `Delete all ${preview.length} library form(s)?`,
            yes: opts.yes,
          });
          if (!ok) {
            logger.warn("Aborted.");
            process.exitCode = 1;
            listing.footer("delete", "fail", timer.elapsedMs());
            return;
          }
          const removed = deleteAllLibraryForms();
          logger.success(`Deleted ${removed.length} library form(s)`);
          listing.footer("delete", "ok", timer.elapsedMs());
          return;
        }

        const preview = previewLibraryForms().find(
          (f) => f.name === resolved.replace(/\.(ya?ml)$/i, ""),
        );
        listing.meta({
          library: linkPath(`${getGformHome()}/forms`),
          target: preview?.name ?? resolved,
        });
        listing.blank();
        if (preview) {
          listing.summary(
            `Would delete library form: ${preview.name} (${preview.steps} steps)`,
          );
          listing.detail(linkPath(preview.path));
        } else {
          listing.summary(`Would delete library form named: ${resolved}`);
        }

        const ok = await confirmDestructive({
          message: `Delete library form "${preview?.name ?? resolved}"?`,
          yes: opts.yes,
        });
        if (!ok) {
          logger.warn("Aborted. Use `gform clean` for artifacts/history/auth.");
          process.exitCode = 1;
          listing.footer("delete", "fail", timer.elapsedMs());
          return;
        }
        const path = deleteLibraryForm(resolved);
        logger.success(`Deleted ${linkPath(path)}`);
        listing.footer("delete", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });
}
