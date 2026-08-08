/** Positional subcommand shorthand → canonical name (top-level only). */
export const POSITIONAL_COMMAND_ALIASES: Readonly<Record<string, string>> = {
  ls: "list",
  v: "view",
  rm: "delete",
  ver: "verify",
  insp: "inspect",
  pol: "policies",
  ren: "rename",
  br: "browsers",
  rs: "restore",
};

/** Second-token aliases under group commands. */
export const GROUP_SUBCOMMAND_ALIASES: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  run: {
    ls: "list",
    v: "view",
    rm: "delete",
  },
  browsers: {
    ls: "list",
    chk: "check",
    def: "default",
    set: "setup",
  },
  auth: {
    ls: "list",
    v: "view",
    rm: "delete",
    ver: "verify",
    cre: "create",
    act: "activate",
  },
  clean: {
    art: "artifacts",
    hist: "history",
  },
  files: {
    ls: "list",
    v: "view",
    rm: "delete",
  },
};

export const GROUP_COMMANDS = new Set(Object.keys(GROUP_SUBCOMMAND_ALIASES));

/** Global boolean short → long flag (root program). */
export const GLOBAL_BOOL_FLAG_ALIASES: Readonly<Record<string, string>> = {
  "-j": "--json",
  "-q": "--quiet",
  "-s": "--silent",
  "-d": "--debug",
  "-F": "--full",
  "-y": "--yes",
  "-ncl": "--no-color",
  "-nlc": "--no-log-channel",
  "-nlp": "--no-log-prefix",
  "-nb": "--no-banner",
};

/** Global value short → long flag (root program). */
export const GLOBAL_VALUE_FLAG_ALIASES: Readonly<Record<string, string>> = {
  "-T": "--top",
  "-jp": "--json-pretty",
  "-fd": "--forms-dir",
};

/**
 * Per-command short → long flags (first path segment or full nested path).
 * Path-aware so `-P` means `--policy` on `run`, not list's boolean `--policy`.
 * `-f` for `--force` is command-scoped (init / add / rename), not global.
 */
export const COMMAND_FLAG_ALIASES: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  run: {
    "-P": "--policy",
    "-r": "--repeat",
    "-C": "--concurrency",
    "-A": "--auth",
    "-D": "--delay",
    "-H": "--headed",
    "-pr": "--profile",
    "-vm": "--variant-mode",
    "-sd": "--skip-duplicates",
    "-si": "--skip-inspect",
    "-na": "--no-assist",
    "-ko": "--keep-open",
    "-nl": "--no-live",
    "-pa": "--prefer-ask",
  },
  "run delete": {
    "-f": "--force",
  },
  init: {
    "-n": "--name",
    "-o": "--out",
    "-f": "--force",
    "-A": "--auth",
    "-pr": "--profile",
  },
  inspect: {
    "-A": "--auth",
    "-pr": "--profile",
  },
  insp: {
    "-A": "--auth",
    "-pr": "--profile",
  },
  verify: {
    "-A": "--auth",
    "-pr": "--profile",
  },
  ver: {
    "-A": "--auth",
    "-pr": "--profile",
  },
  add: {
    "-f": "--force",
  },
  "files add": {
    "-f": "--force",
    "-a": "--as",
  },
  rename: {
    "-f": "--force",
  },
  restore: {
    "-f": "--force",
    "-a": "--save-as",
    "-o": "--out",
  },
  edit: {
    "-ak": "--ask",
    "-e": "--editor",
    "-p": "--print",
  },
  "auth create": {
    "-u": "--url",
    "-o": "--open",
  },
  "browsers setup": {
    "-f": "--force",
  },
  "clean artifacts": {
    "-f": "--force",
  },
  "clean all": {
    "-f": "--force",
  },
  doctor: {
    "-A": "--auth",
    "-B": "--browser",
  },
};

/** Flags that consume the next argv token when expanded from a short form. */
export const VALUE_FLAG_LONGS = new Set([
  "--top",
  "--json-pretty",
  "--forms-dir",
  "--policy",
  "--repeat",
  "--concurrency",
  "--profile",
  "--delay",
  "--variant-mode",
  "--name",
  "--out",
  "--save-as",
  "--as",
  "--url",
  "--open",
  "--editor",
]);

/** All short flags that consume a value (for argv walking). */
export const VALUE_FLAG_SHORTS = new Set([
  ...Object.keys(GLOBAL_VALUE_FLAG_ALIASES),
  "-P",
  "-r",
  "-C",
  "-D",
  "-pr",
  "-vm",
  "-n",
  "-o",
  "-a",
  "-u",
  "-e",
]);
