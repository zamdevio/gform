import type { FormOptions } from "../config/index.js";
import type { PreferAskHost } from "../run/index.js";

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
  preferAsk?: boolean;
  onPreferAsk?: PreferAskHost;
};

/** Soft-wall pause options (login / captcha / fill / …). */
export type AssistPauseOpts = {
  /** Short reason for live panel / logs (login | captcha | fill | validation | …). */
  reason?: string;
  runIndex?: number | null;
  runTotal?: number | null;
  /**
   * Optional live page watch while waiting for Enter.
   * `ready` ends the pause early; `stop` aborts; `warn` logs once per message.
   */
  watch?: AssistPageWatch;
};

/** Poll while paused for human assist. */
export type AssistPageWatch = {
  poll: () => Promise<AssistPagePoll | void>;
  intervalMs?: number;
};

export type AssistPagePoll =
  | { status: "ok" }
  | { status: "ready"; message?: string }
  | { status: "warn"; message: string }
  | {
      status: "stop";
      message: string;
      reasonCode?:
        | "assist-advanced"
        | "assist-headed-required"
        | "error"
        | "cancelled";
    };

/** Result of post-Enter re-check during assist. */
export type AssistClearResult = {
  clear: boolean;
  /** New pause reason if still blocked (same or different wall). */
  reason?: string;
  /** Fresh operator message for the next pause. */
  message?: string;
};

/** High-level page phase during a live run / assist pause. */
export type AssistPagePhase =
  | "fillable"
  | "submitted"
  | "closed"
  | "already"
  | "login"
  | "captcha"
  | "unknown";

export type AssistPageState = {
  phase: AssistPagePhase;
  url: string;
  /** Cheap fingerprint for “page changed but still fillable” warnings. */
  fingerprint: string;
  evidence?: string;
};
