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
