import type { SubmitOutcomeKind } from "../../types/submit/index.js";
import type { WallKind } from "../../types/walls/index.js";

/**
 * Soft walls: solvable with human help (visible browser + Enter).
 * Hard walls: no recovery even with a human — stop, reason, keep run state.
 */
export function wallKindForSubmit(outcome: SubmitOutcomeKind): WallKind {
  switch (outcome) {
    case "captcha":
    case "login":
    case "validation":
      return "soft";
    case "closed":
    case "already":
      return "hard";
    case "ok":
      return "none";
    case "timeout":
    case "error":
      return "hard";
  }
}

export function softWallAssistMessage(outcome: SubmitOutcomeKind): string {
  switch (outcome) {
    case "captcha":
      return "CAPTCHA / bot check — solve it in the browser (worker is paused), then press Enter. We do not bypass challenges. Tip: --keep-open / -ko leaves the window open.";
    case "login":
      return "Sign in to continue — complete Google sign-in in the browser (worker is paused / not filling). Prefer --auth after `gform auth create` / `activate`. Press Enter when the form is fillable.";
    case "validation":
      return "Form validation errors — fix answers in the browser (worker paused), then press Enter. With --auth, signed-in Forms can differ (email collection / already-responded).";
    default:
      return `Soft wall (${outcome}) — finish the hard part in the browser (worker paused), then press Enter.`;
  }
}

export function hardWallReason(outcome: SubmitOutcomeKind, evidence?: string): string {
  const detail = evidence ? ` (${evidence})` : "";
  switch (outcome) {
    case "closed":
      return `Hard wall: form is closed / not accepting responses${detail}. Nothing to assist.`;
    case "already":
      return `Hard wall: this account already responded${detail}. Nothing to assist.`;
    case "timeout":
      return `Hard wall: timed out waiting for a clear submit outcome${detail}.`;
    case "error":
      return `Hard wall: submit ended in error${detail}.`;
    default:
      return `Hard wall: ${outcome}${detail}.`;
  }
}
