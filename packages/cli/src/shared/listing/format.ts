import { style } from "../style.js";
import { appPrefix } from "../logger/format.js";

const META_KEY_WIDTH = 12;
const INDENT = "       ";

/** Right-padded dim meta label + value (expgov inventory meta block). */
export function formatMetaRow(key: string, value: string): string {
  return `${INDENT}${style.dim(key.padEnd(META_KEY_WIDTH))} ${style.white(value)}`;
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

/** `…and N more (use -F/--full or -T/--top <n>)` */
export function formatMoreHidden(hidden: number, total: number): string {
  return `${INDENT}${style.dim(`…and ${hidden} more (showing ${total - hidden} of ${total}; use -F/--full or -T/--top <n>)`)}`;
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
