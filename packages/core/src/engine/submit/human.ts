import { getActiveOp, getHostEmit, logger } from "../../utils/logger.js";
import { emitRunMessage } from "../../shared/run/index.js";
import type { AssistClearResult, AssistPauseOpts } from "../../types/submit/index.js";
import { GformError } from "../../utils/errors.js";

/** True when we can pause for a human (interactive terminal). */
export function canAssistHuman(override?: boolean): boolean {
  if (override === false) return false;
  if (override === true) {
    return Boolean(process.stdin.isTTY);
  }
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

/**
 * Pause automation until the operator presses Enter.
 * Used for soft walls (captcha, login, file pickers) — never for hard walls.
 * Worker does no form work while paused; Enter resumes the same run.
 */
export async function waitForHuman(
  message: string,
  opts: AssistPauseOpts = {},
): Promise<void> {
  const reason = opts.reason?.trim() || "assist";
  const data: Record<string, string | number | boolean | null> = {
    assistPause: true,
    assistReason: reason,
  };
  if (opts.runIndex != null) data.runIndex = opts.runIndex;
  if (opts.runTotal != null) data.runTotal = opts.runTotal;

  emitRunMessage(getHostEmit(), {
    op: getActiveOp(),
    level: "warn",
    message: `⏸ paused · ${reason} — worker idle (not filling)`,
    data,
  });
  logger.warn(message, data);
  logger.notice(
    "Fix the browser if needed, then press Enter to re-check — Ctrl+C aborts",
    data,
  );

  await new Promise<void>((resolve) => {
    process.stdin.resume();
    process.stdin.once("data", () => {
      process.stdin.pause();
      resolve();
    });
  });

  emitRunMessage(getHostEmit(), {
    op: getActiveOp(),
    level: "info",
    message: "▶ re-check after Enter…",
    data: {
      assistPause: false,
      assistResume: true,
      ...(opts.runIndex != null ? { runIndex: opts.runIndex } : {}),
    },
  });
}

/**
 * Pause → Enter → re-check until clear (or max rounds).
 * Keeps pause context (`reason` / message) when the same wall persists or a new one appears.
 */
export async function assistUntilClear(
  initialMessage: string,
  opts: AssistPauseOpts & {
    check: () => Promise<AssistClearResult>;
    maxRounds?: number;
  },
): Promise<void> {
  const maxRounds = opts.maxRounds ?? 5;
  let message = initialMessage;
  let reason = opts.reason?.trim() || "assist";

  for (let round = 1; round <= maxRounds; round += 1) {
    await waitForHuman(message, { ...opts, reason });
    const result = await opts.check();
    if (result.clear) {
      logger.notice(`▶ assist clear · ${reason} — continuing`, {
        assistResume: true,
        ...(opts.runIndex != null ? { runIndex: opts.runIndex } : {}),
      });
      return;
    }
    const nextReason = result.reason?.trim() || reason;
    const changed = nextReason !== reason;
    reason = nextReason;
    message =
      result.message?.trim() ||
      (changed
        ? `Now blocked on ${reason} — fix in the browser, then press Enter to re-check (round ${round}/${maxRounds}).`
        : `${reason} still present — finish it in the browser, then press Enter again (round ${round}/${maxRounds}).`);
    logger.warn(`Assist re-check failed · ${reason} (round ${round}/${maxRounds})`);
  }

  throw new GformError(
    `Assist gave up after ${maxRounds} Enter checks — last reason: ${reason}. Re-run with --auth if this is a login wall, or fix the page and try again.`,
  );
}
