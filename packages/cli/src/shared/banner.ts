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
  browsers: "discover / probe / set default launch browser",
  // Avoid ★ in banner subtitle — some terminals render it width-1 and break the box.
  "browsers list": "paths, found/ready, default",
  "browsers check": "headless launch smoke test",
  "browsers test": "headless launch smoke test",
  "browsers default": "preferred browser for auth create",
  "browsers setup": "host-aware install / guide for a browser",
  doctor: "host health · layout · browsers · library · auth",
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

/** Parent cmds whose default action is only `outputHelp` — banner comes from formatHelp. */
const HELP_ONLY_PARENTS = new Set(["auth", "browsers", "browser", "clean"]);

/**
 * One box banner per real command action.
 * Skipped for `help`, root/`-h`, and help-only parents (`auth`, `browsers`, `clean`)
 * so formatHelp does not double-print a box.
 */
export function maybePrintCommandBanner(
  actionCommand: Command,
  rootProgram: Command,
): void {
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
  // Prefer full path — bare leaf names collide (`browsers list` vs `list`).
  const subtitle =
    SUBTITLES[path] ??
    (path.includes(" ") ? "" : SUBTITLES[name]) ??
    actionCommand.description() ??
    "";
  console.log(`\n${header(title, { subtitle })}\n`);
}
