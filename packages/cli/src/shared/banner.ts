import type { Command } from "commander";
import { header } from "./ansi.js";
import { CLI_NAME } from "./constants/index.js";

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
  "run show": "manifest + log (use -v for batch children)",
  "run last": "most recent run/batch",
  policies: "named run presets",
  auth: "Google session profiles",
  "auth create": "sign in (host Chrome/Brave/Edge)",
  "auth activate": "set active profile for --auth",
  "auth list": "list saved profiles",
  "auth verify": "check session still signed-in",
  "auth show": "profile metadata",
  "auth delete": "remove a profile",
  clean: "purge generated data only",
  "clean artifacts": "preview + remove run artifacts",
  "clean history": "preview + clear history.jsonl",
  "clean auth": "preview + remove auth profiles",
  "clean all": "preview + purge artifacts/history/auth",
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
