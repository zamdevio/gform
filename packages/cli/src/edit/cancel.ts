import type { EditCancelSignal } from "../types/edit/index.js";

export class EditCancelled extends Error {
  readonly signal: EditCancelSignal;

  constructor(signal: EditCancelSignal = "unknown") {
    super(`edit cancelled (${signal})`);
    this.name = "EditCancelled";
    this.signal = signal;
  }
}

export function isEditCancelled(error: unknown): error is EditCancelled {
  return error instanceof EditCancelled;
}

/** Soft cancel (inquirer `.cancel()` / CancelPromptError) — back a level, not session abort. */
export function isPromptCancel(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "CancelPromptError") return true;
  if (error.name === "ExitPromptError" || error.name === "AbortPromptError") {
    return false;
  }
  return /prompt was canceled|prompt was cancelled/i.test(error.message);
}

/** Ctrl+C / Ctrl+Z / signal-exit / AbortSignal force-close of an inquirer prompt. */
export function isForceClosePrompt(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "ExitPromptError" || error.name === "AbortPromptError") {
    return true;
  }
  return /force closed the prompt|prompt was aborted/i.test(error.message);
}

export function signalFromPromptError(error: unknown): EditCancelSignal {
  if (!(error instanceof Error)) return "unknown";
  const msg = error.message;
  if (/\bSIGTSTP\b/.test(msg)) return "SIGTSTP";
  if (/\bSIGTERM\b/.test(msg)) return "SIGTERM";
  if (/\bSIGINT\b/.test(msg)) return "SIGINT";
  return "unknown";
}

/** Map inquirer abort → {@link EditCancelled}; rethrow others. */
export function rethrowEditAbort(
  error: unknown,
  preferred?: EditCancelSignal,
): never {
  if (isForceClosePrompt(error)) {
    throw new EditCancelled(preferred ?? signalFromPromptError(error));
  }
  throw error;
}
