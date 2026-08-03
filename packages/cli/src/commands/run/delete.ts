import type { Command } from "commander";
import {
  deleteArtifact,
  findArtifact,
  GformError,
} from "@zamdevio/gform-core";
import { artifactKindLabel } from "../../shared/constants/index.js";
import { confirmDestructive } from "../../shared/confirm.js";
import { listing } from "../../shared/listing/index.js";
import { linkPath } from "../../shared/link/index.js";
import { logger } from "../../shared/logger/index.js";
import { pickArtifactId } from "../../shared/pick/index.js";
import { formatReasonBits } from "../../shared/reason.js";
import { style } from "../../shared/style.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerRunDeleteCommand(run: Command): void {
  run
    .command("delete")
    .description("Delete one run/batch artifact (+ matching history rows)")
    .argument("[id]", "Artifact id or prefix (TTY picker if omitted)")
    .option("--yes", "Skip confirm (required non-TTY / CI)", false)
    .option(
      "--force",
      "Allow delete when artifact looks live or stale-running",
      false,
    )
    .action(
      async (
        id: string | undefined,
        opts: { yes: boolean; force: boolean },
      ) => {
        const timer = attachWallTimer();
        try {
          const resolved =
            id?.trim() ||
            (await pickArtifactId({
              usage:
                "Pass an artifact id (non-interactive). Example: gform run delete <id>",
            }));

          const entry = findArtifact(resolved);
          if (!entry) throw new GformError(`Artifact not found: ${resolved}`);
          if (entry.id.includes("/")) {
            throw new GformError(
              `Cannot delete batch child "${entry.id}" — delete the parent batch id instead.`,
            );
          }

          const kindLabel = artifactKindLabel(entry.kind);
          listing.meta({
            id: entry.id,
            kind: kindLabel,
            form: entry.form ?? "?",
            status: entry.status ?? "?",
            reason: formatReasonBits(entry.reason, entry.message) ?? undefined,
          });
          listing.blank();
          listing.summary(
            `Would delete ${kindLabel} artifact ${entry.id} (dir + index + history rows)`,
          );
          listing.detail(linkPath(entry.path));
          listing.blank();
          logger.warn(
            "Deleting an artifact also drops its history rows — unique / --once / --skip-duplicates will no longer see this run.",
          );
          if (entry.status === "running") {
            logger.warn(
              "This artifact is marked running — delete is blocked unless --force (prefer waiting for the other terminal to finish).",
            );
          }

          const ok = await confirmDestructive({
            message: `Delete ${kindLabel} artifact ${entry.id}?`,
            yes: opts.yes,
          });
          if (!ok) {
            logger.warn("Aborted.");
            process.exitCode = 1;
            listing.footer("run delete", "fail", timer.elapsedMs());
            return;
          }

          const result = deleteArtifact(resolved, { force: opts.force });
          logger.success(
            `Deleted ${artifactKindLabel(result.kind)} ${style.bold(result.id)}` +
              (result.historyRemoved
                ? ` · history −${result.historyRemoved}`
                : " · history unchanged"),
          );
          listing.detail(linkPath(result.path));
          listing.footer("run delete", "ok", timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );
}
