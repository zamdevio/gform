import { select } from "../../shared/prompt.js";
import type { AuthProfileInfo } from "@zamdevio/gform-core";
import { GformError } from "@zamdevio/gform-core";
import { isPromptCancel } from "../../edit/cancel.js";
import { formatProfileChip } from "./status.js";

/** TTY: interactive picker. Non-TTY: first profile. */
export async function pickAuthProfile(
  profiles: AuthProfileInfo[],
  message = "Select auth profile",
): Promise<string> {
  if (!profiles.length) {
    throw new GformError("No auth profiles. Run: gform auth create <name>");
  }
  if (profiles.length === 1) return profiles[0]!.name;

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    return profiles[0]!.name;
  }

  try {
    return await select({
      message,
      choices: profiles.map((p) => ({
        name: formatProfileChip(p),
        value: p.name,
      })),
    });
  } catch (error) {
    if (isPromptCancel(error)) {
      throw new GformError("Auth profile selection cancelled.");
    }
    throw error;
  }
}
