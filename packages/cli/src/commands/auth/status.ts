import type { AuthProfileInfo, AuthVerifyStatus } from "@zamdevio/gform-core";
import { style } from "../../shared/style.js";
import { pickSep, pickStatusStyle } from "../../shared/pick/style.js";

/** Colorize a saved verify status token. */
export function formatVerifyStatus(
  status: AuthVerifyStatus | string | null | undefined,
): string {
  const st = status ?? "never";
  return pickStatusStyle(st);
}

/** One-line profile chip for pickers / activate tips. */
export function formatProfileChip(p: AuthProfileInfo): string {
  const parts: string[] = [style.bold(p.name)];
  if (p.active) {
    parts.push(pickSep(), style.accent("active"));
  }
  parts.push(
    pickSep(),
    pickStatusStyle(p.lastVerifyStatus ?? "never"),
  );
  const email = p.accountEmail?.trim();
  if (email) {
    parts.push(pickSep(), style.dim(email));
  }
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
