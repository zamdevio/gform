import type { Command } from "commander";
import {
  cleanArtifacts,
  cleanAuth,
  cleanHistory,
  cleanPreview,
  GformError,
} from "@zamdevio/gform-core";
import { logger } from "../../shared/logger/index.js";
import { confirmDestructive } from "../../shared/confirm.js";
import { CLEAN_SCOPES } from "../../shared/constants/index.js";
import type { CleanScope } from "../../types/clean/index.js";
import { renderCleanPreview } from "./render.js";

function parseOlderThan(raw?: string): number | undefined {
  if (raw == null || raw === "") return undefined;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) {
    throw new GformError(`Invalid --older-than: ${raw}`);
  }
  return n;
}

async function runCleanScope(
  scope: Exclude<CleanScope, "all">,
  opts: { yes: boolean; olderThan?: string },
): Promise<void> {
  const olderThanDays = scope === "artifacts" ? parseOlderThan(opts.olderThan) : undefined;
  const preview = cleanPreview(
    olderThanDays != null ? { olderThanDays } : undefined,
  );
  renderCleanPreview(scope, preview, { olderThanDays });

  const ok = await confirmDestructive({
    message: `Delete ${scope}?`,
    yes: opts.yes,
  });
  if (!ok) {
    logger.warn("Aborted.");
    process.exitCode = 1;
    return;
  }

  if (scope === "artifacts") {
    const result = cleanArtifacts({ yes: true, olderThanDays });
    logger.success(
      `Removed ${result.removed.length} artifact(s); kept ${result.kept.length}`,
    );
    return;
  }
  if (scope === "history") {
    const n = cleanHistory({ yes: true });
    logger.success(n ? `Cleared ${n} history line(s)` : "History already empty");
    return;
  }
  const n = cleanAuth({ yes: true });
  logger.success(n ? `Removed ${n} auth profile(s)` : "No auth profiles found");
}

export function registerCleanCommand(program: Command): void {
  const clean = program
    .command("clean")
    .description(
      `Purge generated data (${CLEAN_SCOPES.join(" / ")}). Never deletes forms — use delete.`,
    );

  clean
    .command("artifacts")
    .description("Remove run artifacts (preview, then confirm)")
    .option("--yes", "Skip confirm prompt (required non-TTY)", false)
    .option("--older-than <days>", "Only artifacts older than N days")
    .action(async (opts: { yes: boolean; olderThan?: string }) => {
      await runCleanScope("artifacts", opts);
    });

  clean
    .command("history")
    .description("Clear history.jsonl (preview, then confirm)")
    .option("--yes", "Skip confirm prompt (required non-TTY)", false)
    .action(async (opts: { yes: boolean }) => {
      await runCleanScope("history", opts);
    });

  clean
    .command("auth")
    .description("Remove all auth profiles (preview, then confirm)")
    .option("--yes", "Skip confirm prompt (required non-TTY)", false)
    .action(async (opts: { yes: boolean }) => {
      await runCleanScope("auth", opts);
    });

  clean
    .command("all")
    .description(
      "Remove artifacts + history + auth profiles (preview, then confirm)",
    )
    .option("--yes", "Skip confirm prompt (required non-TTY)", false)
    .option("--older-than <days>", "Only artifacts older than N days")
    .action(async (opts: { yes: boolean; olderThan?: string }) => {
      const olderThanDays = parseOlderThan(opts.olderThan);
      const preview = cleanPreview(
        olderThanDays != null ? { olderThanDays } : undefined,
      );
      renderCleanPreview("all", preview, { olderThanDays });

      const ok = await confirmDestructive({
        message: "Delete artifacts + history + auth profiles?",
        yes: opts.yes,
      });
      if (!ok) {
        logger.warn("Aborted.");
        process.exitCode = 1;
        return;
      }

      const arts = cleanArtifacts({ yes: true, olderThanDays });
      const hist = cleanHistory({ yes: true });
      const auth = cleanAuth({ yes: true });
      logger.success(
        `Cleaned all: artifacts=${arts.removed.length} history=${hist} auth=${auth}`,
      );
    });

  clean.action(() => {
    clean.outputHelp();
  });
}
