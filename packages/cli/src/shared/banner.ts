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
  policies: "named run presets",
  auth: "save Google session for --auth",
  clean: "purge generated data only",
  delete: "remove library forms",
};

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
  // Bare `gform` runs root `.action(() => outputHelp())` — formatHelp already boxes.
  if (actionCommand === rootProgram) return;

  const title = name === CLI_NAME ? CLI_NAME : `${CLI_NAME} ${name}`;
  const subtitle = SUBTITLES[name] ?? actionCommand.description() ?? "";
  console.log(`\n${header(title, { subtitle })}\n`);
}
