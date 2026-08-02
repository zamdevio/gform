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
