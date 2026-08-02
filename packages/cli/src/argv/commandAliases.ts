/** Positional subcommand shorthand → canonical name (top-level only). */
export const POSITIONAL_COMMAND_ALIASES: Readonly<Record<string, string>> = {
  ls: "list",
  rm: "delete",
  ver: "verify",
  insp: "inspect",
  pol: "policies",
  ren: "rename",
  br: "browsers",
};

/**
 * Extra rewrites that expand in preprocess but are **not** shown in help
 * (avoids two full names like `browser, browsers`).
 */
export const POSITIONAL_COMMAND_BACKCOMPAT: Readonly<Record<string, string>> = {
  browser: "browsers",
};

/** Second-token aliases under group commands. */
export const GROUP_SUBCOMMAND_ALIASES: Readonly<
  Record<string, Readonly<Record<string, string>>>
> = {
  run: {
    ls: "list",
    sh: "show",
  },
};

export const GROUP_COMMANDS = new Set(Object.keys(GROUP_SUBCOMMAND_ALIASES));

export function resolvePositionalAlias(token: string): string {
  const key = token.toLowerCase();
  return (
    POSITIONAL_COMMAND_ALIASES[key] ??
    POSITIONAL_COMMAND_BACKCOMPAT[key] ??
    token
  );
}
