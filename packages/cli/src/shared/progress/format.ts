import { style } from "../style.js";

const OK_OUTCOMES = new Set(["ok", "success"]);
const FAIL_OUTCOMES = new Set([
  "failed",
  "fail",
  "error",
  "captcha",
  "login",
  "validation",
  "closed",
]);

/** Colorize `(submit=ok)` — dim key, white punctuation, colored value. */
export function formatSubmitParen(outcome: string): string {
  const raw = outcome.trim() || "n/a";
  const lower = raw.toLowerCase();
  const value = OK_OUTCOMES.has(lower)
    ? style.ok(raw)
    : FAIL_OUTCOMES.has(lower)
      ? style.err(raw)
      : style.warn(raw);
  return `${style.white("(")}${style.dim("submit")}${style.white("=")}${value}${style.white(")")}`;
}

/**
 * Slick finish body (logger.success adds the leading ✓).
 * Example: `2/5  contact  (submit=ok)`
 */
export function formatRunFinishedBody(opts: {
  runIndex?: number | null;
  total?: number | null;
  form: string;
  submit?: string | null;
}): string {
  const parts: string[] = [];
  if (
    typeof opts.runIndex === "number" &&
    opts.runIndex > 0 &&
    typeof opts.total === "number" &&
    opts.total > 0
  ) {
    parts.push(style.dim(`${opts.runIndex}/${opts.total}`));
  }
  parts.push(style.blue(opts.form));
  parts.push(formatSubmitParen(opts.submit ?? "n/a"));
  return parts.join("  ");
}

function formatDurationShort(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0s";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const sec = ms / 1000;
  if (sec < 60) {
    const rounded = Math.round(sec * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}s` : `${rounded.toFixed(1)}s`;
  }
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m${String(s).padStart(2, "0")}s`;
}

/**
 * Final run summary (logger.success adds ✓).
 * Single: `contact  ·  ✓1  ·  3.2s`
 * Multi:  `contact  ·  5×  ·  ✓3 ✗1 ⊘0  ·  rotate  ·  13.1s`
 */
export function formatRunSummaryBody(opts: {
  form: string;
  total: number;
  success: number;
  failed: number;
  skipped: number;
  aborted?: number;
  variantMode?: string | null;
  durationMs?: number | null;
}): string {
  const total = Math.max(1, opts.total);
  const parts: string[] = [style.blue(opts.form)];
  if (total > 1) {
    parts.push(style.dim("·"), style.dim(`${total}×`));
  }
  parts.push(style.dim("·"));
  const counts = [
    style.ok(`✓${opts.success}`),
    style.err(`✗${opts.failed}`),
    style.warn(`⊘${opts.skipped}`),
  ];
  if (opts.aborted && opts.aborted > 0) {
    counts.push(style.warn(`⊗${opts.aborted}`));
  }
  parts.push(counts.join(" "));
  if (opts.variantMode && total > 1) {
    parts.push(style.dim("·"), style.dim(opts.variantMode));
  }
  if (typeof opts.durationMs === "number") {
    parts.push(style.dim("·"), style.dim(formatDurationShort(opts.durationMs)));
  }
  return parts.join(" ");
}
