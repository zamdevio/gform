import { pickOne } from "../../shared/pick/index.js";
import type { AuthProfileInfo } from "@zamdevio/gform-core";
import { formatProfileChip } from "./status.js";

/** TTY: interactive picker. Non-TTY: first profile. */
export async function pickAuthProfile(
  profiles: AuthProfileInfo[],
  message = "Select auth profile",
  opts?: { default?: string },
): Promise<string> {
  return pickOne({
    message,
    choices: profiles.map((p) => ({
      name: formatProfileChip(p),
      value: p.name,
      short: p.name,
    })),
    emptyError: "No auth profiles. Run: gform auth create <name>",
    cancelError: "Auth profile selection cancelled.",
    nonTty: "first",
    default: opts?.default,
  });
}
