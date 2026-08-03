import type { FormOptions } from "../config/index.js";

/** Submit classification outcomes (frozen on run manifests). */
export type SubmitOutcomeKind =
  | "ok"
  | "closed"
  | "already"
  | "login"
  | "captcha"
  | "validation"
  | "timeout"
  | "error";

export type SubmitResult = {
  outcome: SubmitOutcomeKind;
  url?: string;
  evidence?: string;
  at: string;
};

export type SubmitClassifyOptions = FormOptions & {
  /** Pause for human on soft walls (captcha/login/validation). Default: TTY. */
  assist?: boolean;
  /** Visible browser required for assist; when false, soft walls fail with a tip. */
  headed?: boolean;
};

/** Soft-wall pause options (login / captcha / fill / …). */
export type AssistPauseOpts = {
  /** Short reason for live panel / logs (login | captcha | fill | validation | …). */
  reason?: string;
  runIndex?: number | null;
  runTotal?: number | null;
};

/** Result of post-Enter re-check during assist. */
export type AssistClearResult = {
  clear: boolean;
  /** New pause reason if still blocked (same or different wall). */
  reason?: string;
  /** Fresh operator message for the next pause. */
  message?: string;
};
