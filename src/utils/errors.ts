export class GformError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "GformError";
  }
}

export class ConfigError extends GformError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ConfigError";
  }
}

export class ActionError extends GformError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ActionError";
  }
}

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

export class SubmitError extends ActionError {
  readonly result: SubmitResult;

  constructor(result: SubmitResult, options?: { cause?: unknown }) {
    const evidence = result.evidence ? `: ${result.evidence}` : "";
    super(`Submit ${result.outcome}${evidence}`, options);
    this.name = "SubmitError";
    this.result = result;
  }
}
