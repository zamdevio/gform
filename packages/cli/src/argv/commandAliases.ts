/** Positional subcommand shorthand → canonical name (top-level only). */
export const POSITIONAL_COMMAND_ALIASES: Readonly<Record<string, string>> = {
  ls: "list",
  sh: "show",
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
    sh: "show",
  },
  browsers: {
    ls: "list",
  },
  auth: {
    ls: "list",
  },
};

export const GROUP_COMMANDS = new Set(Object.keys(GROUP_SUBCOMMAND_ALIASES));

export function resolvePositionalAlias(token: string): string {
  const key = token.toLowerCase();
  return POSITIONAL_COMMAND_ALIASES[key] ?? token;
}
