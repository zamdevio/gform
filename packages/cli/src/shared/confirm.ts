import { confirm } from "./prompt.js";
import { logger } from "./logger/index.js";
import { getCliRunOptions } from "./run-options.js";
import { isPromptCancel } from "../edit/cancel.js";

function envFlagTruthy(name: string): boolean {
  const v = process.env[name];
  if (v == null || v === "") return false;
  const lower = v.toLowerCase();
  return lower === "1" || lower === "true" || lower === "yes";
}

/** True when the host may ask interactive y/N confirms. */
export function isInteractiveHost(): boolean {
  return preferAskBlockedReason() == null;
}

/**
 * Why `-pa` cannot run on this host (`null` when interactive).
 * Used to fail before any form load / browser work.
 */
export function preferAskBlockedReason(): string | null {
  if (!(process.stdin.isTTY && process.stdout.isTTY)) {
    return "stdin/stdout are not a TTY";
  }
  if (envFlagTruthy("CI") || envFlagTruthy("GITHUB_ACTIONS")) {
    return "CI environment detected (CI / GITHUB_ACTIONS)";
  }
  const run = getCliRunOptions();
  if (run.json) return "global --json / -j is set";
  if (run.silent) return "global --silent / -s is set";
  return null;
}

/**
 * Destructive confirm: interactive TTY → y/N (default **no**);
 * non-interactive (non-TTY / CI / json / silent) → require `--yes`.
 * Returns false on cancel / declined / missing --yes.
 * Wall timer pauses during the prompt when one is attached (via prompt façade).
 */
export async function confirmDestructive(opts: {
  message: string;
  yes: boolean;
}): Promise<boolean> {
  if (opts.yes) return true;

  if (!isInteractiveHost()) {
    const run = getCliRunOptions();
    if (run.json || run.silent) {
      logger.warn("Non-interactive (--json/--silent): pass --yes to confirm.");
    } else if (envFlagTruthy("CI") || envFlagTruthy("GITHUB_ACTIONS")) {
      logger.warn("CI: pass --yes to confirm.");
    } else {
      logger.warn("Non-TTY: pass --yes to confirm.");
    }
    return false;
  }

  try {
    return await confirm({ message: opts.message, default: false });
  } catch (error) {
    if (isPromptCancel(error) || isForceCloseAsDecline(error)) return false;
    throw error;
  }
}

function isForceCloseAsDecline(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "ExitPromptError" ||
    /force closed the prompt/i.test(error.message)
  );
}
