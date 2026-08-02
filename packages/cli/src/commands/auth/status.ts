import type { AuthProfileInfo, AuthVerifyStatus } from "@zamdevio/gform-core";
import { style } from "../../shared/style.js";

/** Colorize a saved verify status token. */
export function formatVerifyStatus(
  status: AuthVerifyStatus | string | null | undefined,
): string {
  const st = status ?? "never";
  if (st === "ok") return style.ok(st);
  if (st === "invalid") return style.err(st);
  if (st === "inconclusive") return style.warn(st);
  return style.dim(st);
}

/** One-line profile chip for pickers / activate tips. */
export function formatProfileChip(p: AuthProfileInfo): string {
  const mark = p.active ? "active" : "";
  const st = p.lastVerifyStatus ?? "never";
  const email = p.accountEmail?.trim() || "";
  const parts = [
    p.name,
    mark ? `(${mark})` : null,
    `[${st}]`,
    email || null,
  ].filter(Boolean);
  return parts.join(" ");
}

/** Detail fragments for list/show rows. */
export function formatVerifyDetailLine(p: AuthProfileInfo): string {
  return [
    p.lastVerifiedAt ? `ok@ ${p.lastVerifiedAt}` : "never ok-verified",
    p.lastVerifyAt ? `attempt@ ${p.lastVerifyAt}` : null,
    p.lastVerifyDetail ? p.lastVerifyDetail.slice(0, 100) : null,
  ]
    .filter(Boolean)
    .join(` ${style.dim("·")} `);
}
