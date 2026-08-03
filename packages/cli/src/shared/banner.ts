import type { Command } from "commander";
import { header } from "./ansi.js";
import { CLI_NAME, commandSubtitle } from "./constants/index.js";
import { getCliRunOptions } from "./run-options.js";
import { maybePrintUpdateNoticeAfterBanner } from "./update/notice.js";

export function commandPath(actionCommand: Command, rootProgram: Command): string {
  const parts: string[] = [];
  let cur: Command | null | undefined = actionCommand;
  while (cur && cur !== rootProgram) {
    parts.unshift(cur.name());
    cur = cur.parent ?? null;
  }
  return parts.join(" ");
}

/** Parent cmds whose default action is only `outputHelp` — banner comes from formatHelp. */
const HELP_ONLY_PARENTS = new Set(["auth", "browsers", "clean"]);

/**
 * One box banner per real command action.
 * Skipped for `help`, root/`-h`, and help-only parents (`auth`, `browsers`, `clean`)
 * so formatHelp does not double-print a box.
 * When a newer npm version is known, prints a yellow ▲ `[notice]` after the header.
 */
export async function maybePrintCommandBanner(
  actionCommand: Command,
  rootProgram: Command,
): Promise<void> {
  const name = actionCommand.name();
  if (name === "help") return;
  if (actionCommand === rootProgram) return;

  // `-h` / `--help` → formatHelp owns the banner.
  if (process.argv.includes("-h") || process.argv.includes("--help")) return;

  const path = commandPath(actionCommand, rootProgram);
  // `gform auth` / `gform browsers` / `gform clean` → help only.
  if (HELP_ONLY_PARENTS.has(path) || HELP_ONLY_PARENTS.has(name)) {
    if (!path.includes(" ")) return;
  }

  const title = path ? `${CLI_NAME} ${path}` : CLI_NAME;
  const subtitle = commandSubtitle(path, () => actionCommand.description());
  console.log(`\n${header(title, { subtitle })}\n`);
  await maybePrintUpdateNoticeAfterBanner(getCliRunOptions(), path);
}
