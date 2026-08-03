import { POSITIONAL_COMMAND_ALIASES } from "../shared/constants/index.js";

export function resolvePositionalAlias(token: string): string {
  const key = token.toLowerCase();
  return POSITIONAL_COMMAND_ALIASES[key] ?? token;
}
