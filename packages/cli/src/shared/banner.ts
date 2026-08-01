import type { Command } from "commander";
import { header, CLI_NAME } from "./ansi.js";

const SUBTITLES: Record<string, string> = {
  list: "forms on the search path",
  init: "scaffold YAML from a public form URL",
  add: "install YAML into the library",
  rename: "rename library (+ cwd twin)",
  edit: "editor or interactive --ask",
  verify: "zod-check form config(s)",
  inspect: "public metadata + risk flags",
  run: "execute steps / list artifacts",
  "run list": "past runs and batches",
  "run show": "manifest + log tail",
  "run last": "most recent run/batch",
  policies: "named run presets",
  auth: "save Google session for --auth",
  "auth login": "interactive Google sign-in",
  clean: "purge generated data only",
  "clean preview": "preview clean targets",
  "clean artifacts": "remove run artifacts",
  "clean history": "clear history.jsonl",
  "clean auth": "remove saved Google session",
  delete: "remove library forms",
};

function commandPath(actionCommand: Command, rootProgram: Command): string {
  const parts: string[] = [];
  let cur: Command | null | undefined = actionCommand;
  while (cur && cur !== rootProgram) {
    parts.unshift(cur.name());
    cur = cur.parent ?? null;
  }
  return parts.join(" ");
}

/**
 * One box banner per real command action.
 * Skipped for `help`, root default-action (bare `gform` → help), and when
 * formatHelp already owns the box (`-h` / `help`).
 */
export function maybePrintCommandBanner(
  actionCommand: Command,
  rootProgram: Command,
): void {
  const name = actionCommand.name();
  if (name === "help") return;
  if (actionCommand === rootProgram) return;

  const path = commandPath(actionCommand, rootProgram);
  const title = path ? `${CLI_NAME} ${path}` : CLI_NAME;
  const subtitle =
    SUBTITLES[path] ?? SUBTITLES[name] ?? actionCommand.description() ?? "";
  console.log(`\n${header(title, { subtitle })}\n`);
}
