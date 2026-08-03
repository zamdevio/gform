import {
  isRunReasonCode,
  RUN_REASON_META,
  type ArtifactEntry,
} from "@zamdevio/gform-core";
import { style } from "./style.js";

/** Color a stable reason code by its tone (ok / skip / warn / err). */
export function styleReason(code: string): string {
  if (!isRunReasonCode(code)) return style.white(code);
  const tone = RUN_REASON_META[code].tone;
  if (tone === "ok") return style.ok(code);
  if (tone === "err") return style.err(code);
  return style.warn(code);
}

/** `reason · message` — reason tinted, message dim. */
export function formatReasonBits(
  reason?: string,
  message?: string,
): string | null {
  if (!reason && !message) return null;
  const parts: string[] = [];
  if (reason) parts.push(styleReason(reason));
  if (message) parts.push(style.dim(message));
  return parts.join(` ${style.dim("·")} `);
}

/** Batch list rollup: ✓/✗/⊘/■ counts from summary. */
export function formatBatchSummaryBits(
  summary: NonNullable<ArtifactEntry["summary"]>,
): string {
  const bits = [
    summary.success > 0 ? style.ok(`✓${summary.success}`) : null,
    summary.failed > 0 ? style.err(`✗${summary.failed}`) : null,
    summary.skipped > 0 ? style.warn(`⊘${summary.skipped}`) : null,
    summary.cancelled != null && summary.cancelled > 0
      ? style.warn(`■${summary.cancelled}`)
      : null,
  ].filter(Boolean);
  if (bits.length) return bits.join(" ");
  return style.dim(
    `✓${summary.success} ✗${summary.failed} ⊘${summary.skipped}` +
      (summary.cancelled != null ? ` ■${summary.cancelled}` : ""),
  );
}
