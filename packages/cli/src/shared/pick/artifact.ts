import type { ArtifactEntry } from "@zamdevio/gform-core";
import { listArtifactEntries } from "@zamdevio/gform-core";
import { artifactKindLabel } from "../constants/index.js";
import { style } from "../style.js";
import { pickOne } from "./one.js";
import { pickDuration, pickSep, pickStatusStyle, pickWhen } from "./style.js";

/** One-line artifact row for TTY pickers. */
export function formatArtifactChip(entry: ArtifactEntry): string {
  const parts: string[] = [
    style.bold(entry.id),
    pickSep(),
    style.dim(`[${artifactKindLabel(entry.kind)}]`),
  ];
  if (entry.form) {
    parts.push(pickSep(), style.white(entry.form));
  }
  if (entry.status) {
    parts.push(pickSep(), pickStatusStyle(entry.status));
  }
  if (typeof entry.durationMs === "number") {
    parts.push(pickSep(), style.dim(pickDuration(entry.durationMs)));
  }
  const when = pickWhen(entry.startedAt);
  if (when) {
    parts.push(pickSep(), style.dim(when));
  }
  return parts.join(" ");
}

/** TTY: pick a top-level artifact id. Non-TTY (multi): error — pass the id. */
export async function pickArtifactId(opts?: {
  usage?: string;
}): Promise<string> {
  const entries = listArtifactEntries();
  return pickOne({
    message: "Select artifact",
    choices: entries.map((e) => ({
      name: formatArtifactChip(e),
      value: e.id,
      short: e.id,
    })),
    emptyError: "No artifacts yet. Run a form, then: gform run list",
    cancelError: "Artifact selection cancelled.",
    nonTty: "error",
    nonTtyError:
      opts?.usage ??
      "Pass an artifact id (non-interactive). Example: gform run show <id>",
  });
}
