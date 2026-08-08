import { getActiveOp, getHostEmit, logger } from "../../utils/logger.js";
import { emitRunMessage } from "../../shared/run/index.js";
import type { AssistClearResult, AssistPauseOpts } from "../../types/submit/index.js";
import { GformError } from "../../utils/errors.js";

/**
 * Whether a failure can / must pause for a human.
 * - `none` — hard stop; heading won't help (or tip is unrelated)
 * - `optional` — headed TTY can pause/fix; headless stops with a headed tip
 * - `required` — cannot proceed without human (file assist, pause step, soft wall)
 */
export type AssistNeed = "none" | "optional" | "required";

/** Tip context for headed-required messages (avoids file tips on fill misses). */
export type AssistTipKind = "fill" | "file" | "pause" | "wall";

/** True when we can pause for a human (interactive terminal). */
export function canAssistHuman(override?: boolean): boolean {
  if (override === false) return false;
  if (override === true) {
    return Boolean(process.stdin.isTTY);
  }
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

/**
 * Soft-wall / file assist for a live run: needs TTY **and** a headed browser.
 * Headless never pauses — no window to fix.
 */
export function canAssistRun(opts: {
  assist?: boolean;
  headed?: boolean;
}): boolean {
  if (opts.headed !== true) return false;
  return canAssistHuman(opts.assist);
}

/** Tip when headless (or assist-off) hits something that needs a visible browser. */
export function assistHeadedRequiredMessage(
  what: string,
  kind: AssistTipKind = "fill",
): string {
  const base =
    `${what} needs a visible browser. Re-run with --headed` +
    ` (optionally --keep-open / -ko) so you can assist — headless never pauses for Enter.`;
  if (kind === "file") {
    return (
      `${base} Or set source.type local|gdrive|remote on file steps` +
      ` to auto-upload when the DOM allows.`
    );
  }
  return base;
}

/**
 * Classify a fill / step failure for assist policy.
 * File steps without a source are `required`; fill option misses are `optional`.
 */
export function classifyAssistNeed(
  message: string,
  opts?: { action?: string; hasFileSource?: boolean },
): AssistNeed {
  const action = opts?.action;
  if (action === "pause") return "required";
  if (action === "file") {
    return opts?.hasFileSource ? "optional" : "required";
  }
  const m = message.toLowerCase();
  if (
    /assist-headed-required|needs a visible browser|soft wall|captcha|login wall/.test(
      m,
    )
  ) {
    return "required";
  }
  if (
    /not found|could not fill|could not find|dropdown option|checkbox "|radio\/rating|text\/date\/time input/.test(
      m,
    )
  ) {
    return "optional";
  }
  return "none";
}

/** Operator-facing tip line for a classified assist need (no file tip on fill). */
export function assistNeedTip(
  need: AssistNeed,
  opts: { label: string; tipKind?: AssistTipKind },
): string | null {
  if (need === "none") return null;
  const tipKind = opts.tipKind ?? "fill";
  if (need === "required") {
    return assistHeadedRequiredMessage(opts.label, tipKind);
  }
  // optional
  return (
    `Assist optional — re-run with --headed (-H) to pause and fix "${opts.label}",` +
    ` or correct the YAML value / selector.`
  );
}

type EnterWait = {
  promise: Promise<"enter">;
  cancel: () => void;
};

function startEnterWait(): EnterWait {
  let onData: ((chunk: Buffer | string) => void) | undefined;
  let cancelled = false;

  const stdin = process.stdin;
  const hadRaw = typeof stdin.isRaw === "boolean" ? stdin.isRaw : undefined;
  const canRaw =
    stdin.isTTY === true && typeof stdin.setRawMode === "function";

  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    if (onData) stdin.off("data", onData);
    if (canRaw && typeof stdin.setRawMode === "function") {
      stdin.setRawMode(hadRaw === true);
    }
    try {
      stdin.pause();
    } catch {
      /* ignore */
    }
  };

  const promise = new Promise<"enter">((resolve) => {
    if (canRaw) stdin.setRawMode(true);
    stdin.resume();
    onData = (chunk: Buffer | string) => {
      if (cancelled) return;
      const s = typeof chunk === "string" ? chunk : chunk.toString("utf8");
      if (!canRaw || s.includes("\r") || s.includes("\n")) {
        cancel();
        resolve("enter");
      }
    };
    stdin.on("data", onData);
  });

  return { promise, cancel };
}

/**
 * Pause automation until the operator presses Enter (or watch says ready/stop).
 * Used for soft walls (captcha, login, file pickers) — never for hard walls.
 * Worker does no form work while paused; Enter resumes the same run.
 * Callers must gate with {@link canAssistRun} first (headed + TTY).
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

  const enter = startEnterWait();
  const warned = new Set<string>();
  const intervalMs = Math.max(250, opts.watch?.intervalMs ?? 750);
  let timer: ReturnType<typeof setInterval> | undefined;

  const stopTimer = () => {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };

  try {
    if (!opts.watch) {
      await enter.promise;
    } else {
      await new Promise<void>((resolve, reject) => {
        let done = false;
        const settleOk = () => {
          if (done) return;
          done = true;
          stopTimer();
          enter.cancel();
          resolve();
        };
        const settleErr = (error: unknown) => {
          if (done) return;
          done = true;
          stopTimer();
          enter.cancel();
          reject(error);
        };

        void enter.promise.then(() => settleOk()).catch(settleErr);

        timer = setInterval(() => {
          void (async () => {
            if (done) return;
            try {
              const hit = await opts.watch!.poll();
              if (!hit || hit.status === "ok") return;
              if (hit.status === "warn") {
                if (!warned.has(hit.message)) {
                  warned.add(hit.message);
                  logger.warn(hit.message, { assistWatch: "warn" });
                }
                return;
              }
              if (hit.status === "ready") {
                if (hit.message) {
                  logger.notice(hit.message, { assistWatch: "ready" });
                }
                settleOk();
                return;
              }
              if (hit.status === "stop") {
                settleErr(
                  new GformError(hit.message, {
                    reasonCode: hit.reasonCode ?? "assist-advanced",
                  }),
                );
              }
            } catch (error) {
              settleErr(error);
            }
          })();
        }, intervalMs);
      });
    }
  } finally {
    stopTimer();
    enter.cancel();
  }

  emitRunMessage(getHostEmit(), {
    op: getActiveOp(),
    level: "info",
    message: "▶ re-check after assist…",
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
