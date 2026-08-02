import { select } from "../../shared/prompt.js";
import {
  GformError,
  listBrowserTargets,
  type BrowserOpenId,
} from "@zamdevio/gform-core";
import { isPromptCancel } from "../../edit/cancel.js";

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
  if (!targets.length) {
    throw new GformError("No browsers available. Install Chrome or run with Playwright.");
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    const preferred = targets.find((t) => t.preferred && t.status === "ready");
    const ready = targets.find((t) => t.status === "ready");
    return (preferred ?? ready ?? targets[0]!).id;
  }

  try {
    return await select({
      message,
      choices: targets.map((t) => ({
        name: `${t.id}${t.preferred ? " ★ default" : ""} [${t.status}] — ${t.label}`,
        value: t.id,
      })),
    });
  } catch (error) {
    if (isPromptCancel(error)) {
      throw new GformError("Browser selection cancelled.");
    }
    throw error;
  }
}
