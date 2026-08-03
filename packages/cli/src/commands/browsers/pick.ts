import { pickOne } from "../../shared/pick/index.js";
import { pickSep, pickStatusStyle } from "../../shared/pick/style.js";
import { style } from "../../shared/style.js";
import {
  listBrowserTargets,
  type BrowserOpenId,
} from "@zamdevio/gform-core";

/** One-line browser row for TTY pickers. */
function formatBrowserChip(t: {
  id: string;
  label: string;
  status: string;
  preferred?: boolean;
}): string {
  const parts: string[] = [style.bold(t.id)];
  if (t.preferred) {
    parts.push(style.accent("★"));
  }
  parts.push(pickSep(), pickStatusStyle(t.status), pickSep(), style.dim(t.label));
  return parts.join(" ");
}

/** TTY picker among available targets (includes Playwright). */
export async function pickBrowserOpenId(
  message = "Select browser",
  opts?: { availableOnly?: boolean },
): Promise<BrowserOpenId> {
  const availableOnly = opts?.availableOnly ?? true;
  let targets = listBrowserTargets().filter((t) =>
    availableOnly ? t.status !== "missing" : true,
  );
  // Prefer launchable targets in the picker (ready before found).
  targets = [...targets].sort((a, b) => {
    const rank = (s: string) => (s === "ready" ? 0 : s === "found" ? 1 : 2);
    return rank(a.status) - rank(b.status);
  });

  return pickOne({
    message,
    choices: targets.map((t) => ({
      name: formatBrowserChip(t),
      value: t.id,
      short: t.id,
    })),
    emptyError:
      "No browsers available. Install Chrome or run with Playwright.",
    cancelError: "Browser selection cancelled.",
    nonTty: () => {
      const preferred = targets.find((t) => t.preferred && t.status === "ready");
      const ready = targets.find((t) => t.status === "ready");
      return (preferred ?? ready ?? targets[0]!).id;
    },
  });
}
