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
