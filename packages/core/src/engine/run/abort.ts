/**
 * Process-wide abort for concurrent batches (SIGINT / closed browser).
 * Warns immediately on first signal (via host notify); second signal force-exits.
 *
 * Keep-open phase: after a successful run with `-ko`, Ctrl+C/Z/TERM closes the
 * browser and exits cleanly (not "Interrupted" / fail).
 */
import { closeAllTrackedSessions } from "../browser/sessions.js";

let aborted = false;
let reason: string | undefined;
let signalCount = 0;
let onAbortNotify: ((why: string) => void) | undefined;
/** True while waiting for the operator to close a keep-open browser. */
let keepOpenPhase = false;

export function isRunAborted(): boolean {
  return aborted;
}

export function markRunAborted(why = "signal"): void {
  if (aborted) return;
  aborted = true;
  reason = why;
}

export function resetRunAbort(): void {
  aborted = false;
  reason = undefined;
  signalCount = 0;
  keepOpenPhase = false;
}

export function beginKeepOpenPhase(): void {
  keepOpenPhase = true;
  signalCount = 0;
}

export function endKeepOpenPhase(): void {
  keepOpenPhase = false;
}

export function isKeepOpenPhase(): boolean {
  return keepOpenPhase;
}

export function setAbortNotify(fn?: (why: string) => void): void {
  onAbortNotify = fn;
}

export function isBrowserClosedError(error: unknown): boolean {
  const msg = errorMessage(error);
  return /has been closed|Target page|Target context|browser has been closed/i.test(msg);
}

/** Strip Playwright "Call log:" bodies unless debug. Never re-append cause when already in message. */
export function formatAbortDetail(error: unknown, debug = false): string {
  const msg = primaryErrorMessage(error);
  if (debug) return msg.trim();
  const idx = msg.search(/\nCall log:/i);
  const head = (idx >= 0 ? msg.slice(0, idx) : msg).trim();
  // Prefer the operator tip line if present; else first non-empty line
  const lines = head.split("\n").map((l) => l.trim()).filter(Boolean);
  const tip = lines.find((l) => /^Tip:/i.test(l));
  if (tip && lines[0]) return `${lines[0]}\n  ${tip}`;
  return (lines[0] ?? head).trim();
}

function primaryErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause =
    error.cause instanceof Error ? error.cause.message.trim() : "";
  const msg = error.message.trim();
  // Wrapped ActionError often embeds the cause already — don't duplicate.
  if (cause && !msg.includes(cause)) {
    return `${msg}\n${cause}`;
  }
  return msg;
}

/** Minimal ANSI fallback when host notify is missing (core has no chalk). */
function syncWarnFallback(message: string): void {
  const yellow = "\u001b[33m";
  const dim = "\u001b[2m";
  const reset = "\u001b[0m";
  const cyan = "\u001b[36m";
  // eslint-disable-next-line no-console
  console.error(
    `\n${dim}[${reset}${cyan}gform${reset}${dim}]${reset} ${dim}[${reset}${yellow}warn${reset}${dim}]${reset} ${message}`,
  );
}

function notify(msg: string): void {
  let notified = false;
  try {
    if (onAbortNotify) {
      onAbortNotify(msg);
      notified = true;
    }
  } catch {
    // fall through
  }
  if (!notified) syncWarnFallback(msg);
}

export function installBatchAbortHandlers(): () => void {
  const onSignal = (signal: NodeJS.Signals) => {
    // Post-run keep-open: operator done looking — close browser, stay successful.
    if (keepOpenPhase) {
      signalCount += 1;
      if (signalCount >= 2) {
        syncWarnFallback(`force exit (${signal})`);
        process.exit(0);
      }
      const label =
        signal === "SIGTSTP"
          ? "Ctrl+Z"
          : signal === "SIGTERM"
            ? "SIGTERM"
            : "Ctrl+C";
      notify(`Keep-open · exiting (${label}) — closing browser…`);
      // Force success exit — never leave SIGINT/130 for the shell prompt.
      process.exitCode = 0;
      void closeAllTrackedSessions();
      return;
    }

    signalCount += 1;
    if (signalCount >= 2) {
      syncWarnFallback(`force exit (${signal})`);
      process.exit(130);
    }

    const why = signal === "SIGTERM" ? "SIGTERM" : "SIGINT";
    const first = !aborted;
    markRunAborted("signal");
    if (process.exitCode == null || process.exitCode === 0) {
      process.exitCode = 130;
    }

    if (first) {
      notify(`Interrupted (${why}) — stopping workers, please wait…`);
    }

    void closeAllTrackedSessions();
  };

  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);
  process.on("SIGTSTP", onSignal);
  return () => {
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    process.off("SIGTSTP", onSignal);
    setAbortNotify(undefined);
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    const cause =
      error.cause instanceof Error ? error.cause.message.trim() : "";
    const msg = error.message.trim();
    if (cause && !msg.includes(cause)) return `${msg}\n${cause}`;
    return msg;
  }
  return String(error);
}
