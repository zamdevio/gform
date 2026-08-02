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
      return "CAPTCHA / bot check — solve it in the browser window, then press Enter (we do not bypass challenges). Tip: --keep-open / -ko leaves the window open.";
    case "login":
      return "Google login / permission wall — sign in in the browser (or re-run with --auth after `gform auth create` / `activate`).";
    case "validation":
      return "Form validation errors on the page — fix answers in the browser, then continue. With --auth, signed-in Forms can differ (email collection / already-responded); try --headed or re-check answers.";
    default:
      return `Soft wall (${outcome}) — finish the hard part in the browser, then continue.`;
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
