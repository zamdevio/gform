import {
  COMMAND_FLAG_ALIASES,
  GLOBAL_BOOL_FLAG_ALIASES,
  GLOBAL_VALUE_FLAG_ALIASES,
  VALUE_FLAG_LONGS,
  VALUE_FLAG_SHORTS,
} from "../shared/constants/index.js";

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
    "--no-banner": "-nb",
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
