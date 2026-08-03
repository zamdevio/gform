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
import { listing } from "../../shared/listing/index.js";
import { attachWallTimer } from "../../shared/timer/index.js";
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
  opts: { yes: boolean; olderThan?: string; force?: boolean },
): Promise<void> {
  const timer = attachWallTimer();
  const cmd = `clean ${scope}`;
  try {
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
      listing.footer(cmd, "fail", timer.elapsedMs());
      return;
    }

    if (scope === "artifacts") {
      const result = cleanArtifacts({
        yes: true,
        olderThanDays,
        force: opts.force,
      });
      logger.success(
        `Removed ${result.removed.length} artifact(s); kept ${result.kept.length}`,
      );
      if (result.skippedLive.length) {
        logger.warn(
          `Skipped ${result.skippedLive.length} live/stale-running artifact(s) — wait for them to finish, or pass --force: ${result.skippedLive.join(", ")}`,
        );
      }
    } else if (scope === "history") {
      const n = cleanHistory({ yes: true });
      logger.success(n ? `Cleared ${n} history line(s)` : "History already empty");
    } else {
      const n = cleanAuth({ yes: true });
      logger.success(n ? `Removed ${n} auth profile(s)` : "No auth profiles found");
    }
    listing.footer(cmd, "ok", timer.elapsedMs());
  } finally {
    timer.dispose();
  }
}

export function registerCleanCommand(program: Command): void {
  const clean = program
    .command("clean")
    .description(
      `Purge generated data (${CLEAN_SCOPES.join(" / ")}). Never deletes forms — use delete.`,
    );

  const yesOpt = "Skip confirm (required non-TTY / CI)";

  clean
    .command("artifacts")
    .description("Remove run artifacts (preview, then confirm)")
    .option("--yes", yesOpt, false)
    .option("--older-than <days>", "Only artifacts older than N days")
    .option(
      "--force",
      "Also remove live/stale-running artifacts (default: skip them)",
      false,
    )
    .action(async (opts: { yes: boolean; olderThan?: string; force: boolean }) => {
      await runCleanScope("artifacts", opts);
    });

  clean
    .command("history")
    .description("Clear history.jsonl (preview, then confirm)")
    .option("--yes", yesOpt, false)
    .action(async (opts: { yes: boolean }) => {
      await runCleanScope("history", opts);
    });

  clean
    .command("auth")
    .description("Remove all auth profiles (preview, then confirm)")
    .option("--yes", yesOpt, false)
    .action(async (opts: { yes: boolean }) => {
      await runCleanScope("auth", opts);
    });

  clean
    .command("all")
    .description(
      "Remove artifacts + history + auth profiles (preview, then confirm)",
    )
    .option("--yes", yesOpt, false)
    .option("--older-than <days>", "Only artifacts older than N days")
    .option(
      "--force",
      "Also remove live/stale-running artifacts (default: skip them)",
      false,
    )
    .action(async (opts: { yes: boolean; olderThan?: string; force: boolean }) => {
      const timer = attachWallTimer();
      try {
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
          listing.footer("clean all", "fail", timer.elapsedMs());
          return;
        }

        const arts = cleanArtifacts({
          yes: true,
          olderThanDays,
          force: opts.force,
        });
        const hist = cleanHistory({ yes: true });
        const auth = cleanAuth({ yes: true });
        logger.success(
          `Cleaned all: artifacts=${arts.removed.length} history=${hist} auth=${auth}`,
        );
        if (arts.skippedLive.length) {
          logger.warn(
            `Skipped ${arts.skippedLive.length} live/stale-running artifact(s) — wait, or pass --force: ${arts.skippedLive.join(", ")}`,
          );
        }
        listing.footer("clean all", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });

  clean.action(() => {
    clean.outputHelp();
  });
}
