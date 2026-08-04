/** Stable run reason codes — frozen on manifests / history / batch children. */
export const RUN_REASON_CODES = [
  "ok",
  "once",
  "skip-duplicates",
  "unique-field",
  "cancelled",
  "signal",
  "running",
  "error",
  /** Soft wall / file assist needed a visible browser; headless run stopped. */
  "assist-headed-required",
  /** Optional file step: Enter with no upload detected. */
  "file-skipped",
  /** Operator left the fillable form during assist (manual submit / navigation). */
  "assist-advanced",
] as const;

export type RunReasonCode = (typeof RUN_REASON_CODES)[number];

export type RunReasonTone = "ok" | "skip" | "warn" | "err";

export type RunReasonMeta = {
  /** Default human line when no override is supplied at write time. */
  message: string;
  tone: RunReasonTone;
};

export const RUN_REASON_META: Readonly<Record<RunReasonCode, RunReasonMeta>> = {
  ok: { message: "Completed successfully", tone: "ok" },
  once: {
    message: "Skipped — fingerprint already succeeded (--once)",
    tone: "skip",
  },
  "skip-duplicates": {
    message: "Skipped — fingerprint already succeeded (--skip-duplicates)",
    tone: "skip",
  },
  "unique-field": {
    message: "Skipped — unique field values already used",
    tone: "skip",
  },
  cancelled: {
    message: "Cancelled by operator signal",
    tone: "warn",
  },
  signal: {
    message: "Interrupted by signal",
    tone: "warn",
  },
  running: {
    message: "Run still in progress",
    tone: "warn",
  },
  error: {
    message: "Run failed",
    tone: "err",
  },
  "assist-headed-required": {
    message:
      "Assist needs a visible browser — re-run with --headed (and --keep-open if useful)",
    tone: "err",
  },
  "file-skipped": {
    message: "File step skipped — no upload detected after assist",
    tone: "skip",
  },
  "assist-advanced": {
    message:
      "Page left the fillable form during assist (manual submit or navigation)",
    tone: "err",
  },
};

export function isRunReasonCode(value: string): value is RunReasonCode {
  return (RUN_REASON_CODES as readonly string[]).includes(value);
}

/** Resolve frozen reason + message for artifact / history writes. */
export function resolveRunReason(
  code: RunReasonCode,
  messageOverride?: string,
): { reason: RunReasonCode; message: string } {
  const meta = RUN_REASON_META[code];
  const trimmed = messageOverride?.trim();
  return {
    reason: code,
    message: trimmed && trimmed.length > 0 ? trimmed : meta.message,
  };
}
