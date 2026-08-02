import { style } from "../style.js";
import { appPrefix } from "../logger/format.js";
import { stripAnsiVisible } from "../ansi.js";

const META_KEY_WIDTH = 12;
const INDENT = "       ";

/**
 * Semantic color for meta values (expgov-style inventory blocks).
 * Leaves pre-styled / link values alone.
 */
export function colorMetaValue(key: string, value: string): string {
  if (value !== stripAnsiVisible(value)) return value;
  const k = key.toLowerCase();
  const v = value.trim().toLowerCase();

  if (
    k === "form" ||
    k === "name" ||
    k === "runid" ||
    k === "batchid" ||
    k === "batch"
  ) {
    if (v === "starting…" || v === "starting...") return style.dim(value);
    return style.bold(style.white(value));
  }
  if (k === "status" || k === "submit") {
    if (v === "success" || v === "finished" || v === "ok") return style.ok(value);
    if (v === "failed" || v === "error") return style.err(value);
    if (v === "cancelled" || v === "skipped" || v === "running") return style.warn(value);
    return style.white(value);
  }
  if (k === "pools" || k === "headed" || k === "auth" || k === "strict") {
    if (v === "yes" || v === "on" || v === "ok" || v === "hit") return style.ok(value);
    if (v === "no" || v === "off" || v === "none" || v === "(none)") return style.dim(value);
  }
  if (k === "unique") {
    if (v === "(none)" || v === "none") return style.dim(value);
    return style.accent(value);
  }
  if (k === "dedupe") {
    if (v === "off" || v === "none") return style.dim(value);
    return style.warn(value);
  }
  if (k === "assist") {
    if (v === "on") return style.ok(value);
    if (v === "off") return style.warn(value);
    return style.dim(value);
  }
  if (k === "policy" && (v === "(none)" || v === "none")) return style.dim(value);
  if (k === "policy") return style.accent(value);
  if (k === "variant") return style.accent(value);
  if (
    k === "path" ||
    k === "url" ||
    k === "config" ||
    k === "started" ||
    k === "finished"
  ) {
    return style.dim(value);
  }
  if (
    k === "steps" ||
    k === "repeat" ||
    k === "concurrency" ||
    k === "success" ||
    k === "failed" ||
    k === "skipped" ||
    k === "cancelled" ||
    k === "index"
  ) {
    if (k === "failed" && v !== "0") return style.err(value);
    if ((k === "success" || k === "steps") && v !== "0") return style.ok(value);
    return style.white(value);
  }
  if (k === "duration" || /ms$/i.test(value)) return style.white(value);
  if (v === "yes" || v === "ok" || v === "hit") return style.ok(value);
  if (v === "no" || v === "none" || v === "(none)") return style.dim(value);
  return style.white(value);
}

/** Right-padded dim meta label + colored value. */
export function formatMetaRow(key: string, value: string): string {
  return `${INDENT}${style.dim(key.padEnd(META_KEY_WIDTH))} ${colorMetaValue(key, value)}`;
}

/** Bullet row: `· body` */
export function formatBullet(body: string): string {
  return `${INDENT}${style.dim("·")} ${body}`;
}

/** Continuation / path under a bullet (extra indent). */
export function formatBulletDetail(body: string): string {
  return `${INDENT}  ${style.dim(body)}`;
}

/** Section title (dim). */
export function formatSection(title: string): string {
  return `${INDENT}${style.dim(title)}`;
}

/** Shared “…and N more …” copy (listing + live panel). */
export function formatMoreHiddenMessage(hidden: number, total: number): string {
  return `…and ${hidden} more (showing ${total - hidden} of ${total}; use -F/--full or -T/--top <n>)`;
}

/** `…and N more (showing X of Y; use -F/--full or -T/--top <n>)` */
export function formatMoreHidden(hidden: number, total: number): string {
  return `${INDENT}${style.dim(formatMoreHiddenMessage(hidden, total))}`;
}

/** `gform  summary: …` */
export function formatSummary(text: string): string {
  return `${appPrefix()}  ${style.dim("summary:")} ${style.white(text)}`;
}

/** `gform  list · ok · 12ms` */
export function formatFooter(
  command: string,
  status: "ok" | "fail" | "error",
  durationMs?: number,
): string {
  const statusText =
    status === "ok"
      ? style.ok(status)
      : status === "fail"
        ? style.warn(status)
        : style.err(status);
  const timing =
    typeof durationMs === "number" ? ` ${style.dim("·")} ${style.white(`${durationMs}ms`)}` : "";
  return `${appPrefix()}  ${style.bold(command)} ${style.dim("·")} ${statusText}${timing}`;
}
