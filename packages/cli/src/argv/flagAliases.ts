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
    "-pr": "--profile",
    "-vm": "--variant-mode",
    "-sd": "--skip-duplicates",
    "-si": "--skip-inspect",
    "-na": "--no-assist",
    "-ko": "--keep-open",
    "-nl": "--no-live",
  },
  init: {
    "-n": "--name",
    "-o": "--out",
    "-f": "--force",
  },
  add: {
    "-f": "--force",
  },
  rename: {
    "-f": "--force",
  },
  restore: {
    "-f": "--force",
    "-a": "--save-as",
    "-o": "--out",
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
]);

export function flagLongTakesValue(longFlag: string): boolean {
  return VALUE_FLAG_LONGS.has(longFlag);
}

export function shortFlagTakesValue(shortFlag: string): boolean {
  return VALUE_FLAG_SHORTS.has(shortFlag);
}

export function lookupCommandFlagAlias(
  commandPath: string,
  shortFlag: string,
): string | undefined {
  const exact = COMMAND_FLAG_ALIASES[commandPath]?.[shortFlag];
  if (exact) return exact;
  const head = commandPath.split(" ")[0] ?? "";
  return COMMAND_FLAG_ALIASES[head]?.[shortFlag];
}

export function lookupFlagAlias(
  shortFlag: string,
  commandPath: string,
): string | undefined {
  const scoped = lookupCommandFlagAlias(commandPath, shortFlag);
  if (scoped) return scoped;
  if (shortFlag in GLOBAL_BOOL_FLAG_ALIASES) {
    return GLOBAL_BOOL_FLAG_ALIASES[shortFlag];
  }
  if (shortFlag in GLOBAL_VALUE_FLAG_ALIASES) {
    return GLOBAL_VALUE_FLAG_ALIASES[shortFlag];
  }
  return undefined;
}

/** Long → short for help Options injection (not already printed by Commander). */
export function globalLongToHelpShort(): Readonly<Record<string, string>> {
  return {
    // Subcommands re-declare `--json`; inject `-j` so help matches preprocess.
    "--json": "-j",
    "--json-pretty": "-jp",
    "--no-color": "-ncl",
    "--no-log-channel": "-nlc",
    "--no-log-prefix": "-nlp",
    "--forms-dir": "-fd",
    "--yes": "-y",
  };
}

/** Long → short for a command path (help Options injection). */
export function commandLongToHelpShort(
  commandPath: string,
): Readonly<Record<string, string>> {
  const out: Record<string, string> = {};
  const exact = COMMAND_FLAG_ALIASES[commandPath];
  const head = COMMAND_FLAG_ALIASES[commandPath.split(" ")[0] ?? ""];
  for (const map of [head, exact]) {
    if (!map) continue;
    for (const [short, long] of Object.entries(map)) {
      out[long] = short;
    }
  }
  return out;
}
