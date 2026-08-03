import { style } from "../style.js";

/** Colorize run/artifact/auth-ish status tokens for picker rows. */
export function pickStatusStyle(status: string): string {
  if (status === "success" || status === "finished" || status === "ok" || status === "ready") {
    return style.ok(status);
  }
  if (status === "failed" || status === "invalid" || status === "missing") {
    return style.err(status);
  }
  if (
    status === "cancelled" ||
    status === "skipped" ||
    status === "running" ||
    status === "found" ||
    status === "inconclusive" ||
    status === "never"
  ) {
    return style.warn(status);
  }
  return style.white(status);
}

/** Compact duration for picker chips (`3.2s`, `1m05s`). */
export function pickDuration(ms: number): string {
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

/** `2026-08-03 12:34` from ISO-ish startedAt. */
export function pickWhen(iso: string | undefined): string | undefined {
  if (!iso?.trim()) return undefined;
  const t = iso.trim().replace("T", " ");
  return t.length >= 16 ? t.slice(0, 16) : t;
}

export function pickSep(): string {
  return style.dim("·");
}

/** Prompt title with total count — e.g. `Select artifact · 12`. */
export function formatPickMessage(message: string, count: number): string {
  return `${message} ${pickSep()} ${style.dim(String(count))}`;
}
