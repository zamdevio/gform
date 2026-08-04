import type { SubmitResult } from "../types/submit/index.js";
import type { RunReasonCode } from "../shared/constants/reasons.js";

export class GformError extends Error {
  readonly reasonCode?: RunReasonCode;

  constructor(
    message: string,
    options?: { cause?: unknown; reasonCode?: RunReasonCode },
  ) {
    super(message, options);
    this.name = "GformError";
    this.reasonCode = options?.reasonCode;
  }
}

export class ConfigError extends GformError {
  constructor(
    message: string,
    options?: { cause?: unknown; reasonCode?: RunReasonCode },
  ) {
    super(message, options);
    this.name = "ConfigError";
  }
}

export class ActionError extends GformError {
  constructor(
    message: string,
    options?: { cause?: unknown; reasonCode?: RunReasonCode },
  ) {
    super(message, options);
    this.name = "ActionError";
  }
}

export class SubmitError extends ActionError {
  readonly result: SubmitResult;

  constructor(
    result: SubmitResult,
    options?: { cause?: unknown; reasonCode?: RunReasonCode },
  ) {
    const evidence = result.evidence ? `: ${result.evidence}` : "";
    super(`Submit ${result.outcome}${evidence}`, options);
    this.name = "SubmitError";
    this.result = result;
  }
}
