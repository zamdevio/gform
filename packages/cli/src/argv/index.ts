/**
 * Canonical subcommand names. Positional aliases expand in {@link preprocessArgv}.
 */
import {
  GROUP_COMMANDS,
  GROUP_SUBCOMMAND_ALIASES,
  resolvePositionalAlias,
} from "./commandAliases.js";
import {
  flagLongTakesValue,
  lookupFlagAlias,
  shortFlagTakesValue,
} from "./flagAliases.js";

export { injectCommandAliasesIntoHelp } from "./inject-help.js";

/** Options that consume the next argv token (must not be treated as a subcommand). */
const GLOBAL_OPTION_WITH_VALUE = new Set([
  "-T",
  "--top",
  "--json-pretty",
  "-jp",
  "-fd",
  "--forms-dir",
]);

function argvOptionTakesValue(token: string): boolean {
  if (shortFlagTakesValue(token)) return true;
  return flagLongTakesValue(token);
}

function peekCommandPath(argv: string[]): string {
  const args = argv.slice(2);
  const segments: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const raw = args[i]!;
    if (raw.startsWith("-")) {
      if (argvOptionTakesValue(raw) || GLOBAL_OPTION_WITH_VALUE.has(raw)) i += 1;
      continue;
    }
    const key = raw.toLowerCase();
    if (segments.length === 0) {
      const top = resolvePositionalAlias(key);
      segments.push(top);
      if (GROUP_COMMANDS.has(top)) continue;
      break;
    }
    if (segments.length === 1 && GROUP_COMMANDS.has(segments[0]!)) {
      const sub = GROUP_SUBCOMMAND_ALIASES[segments[0]!]?.[key] ?? raw;
      segments.push(sub);
    }
    break;
  }
  return segments.join(" ");
}

/** Expand short flags before Commander parses argv (path-aware for per-command maps). */
function expandArgvShortFlags(argv: string[]): string[] {
  const commandPath = peekCommandPath(argv);
  const out: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    const long = lookupFlagAlias(token, commandPath);
    if (long) {
      out.push(long);
      if (argvOptionTakesValue(token)) {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("-")) {
          out.push(next);
          i += 1;
        } else if (long === "--json-pretty") {
          // `-jp` alone → pretty on (Commander `<bool>` needs a token).
          out.push("true");
        }
      }
      continue;
    }
    out.push(token);
  }
  return out;
}

function rewritePositionalCommandAliases(argv: string[]): string[] {
  const out = [...argv];
  let phase: "top" | "group-sub" | "done" = "top";
  let currentGroup: string | null = null;
  for (let i = 2; i < out.length; i++) {
    const token = out[i]!;
    if (token.startsWith("-")) {
      if (argvOptionTakesValue(token) || GLOBAL_OPTION_WITH_VALUE.has(token)) {
        i += 1;
      }
      continue;
    }
    const key = token.toLowerCase();
    if (phase === "top") {
      const resolved = resolvePositionalAlias(key);
      out[i] = resolved;
      if (GROUP_COMMANDS.has(resolved)) {
        currentGroup = resolved;
        phase = "group-sub";
      } else {
        phase = "done";
      }
      continue;
    }
    if (phase === "group-sub" && currentGroup) {
      const sub = GROUP_SUBCOMMAND_ALIASES[currentGroup]?.[key];
      if (sub) out[i] = sub;
      phase = "done";
      continue;
    }
    phase = "done";
  }
  return out;
}

/** Resolve one help topic segment (e.g. `ls` → `list`, `sh` under run → `show`). */
export function resolveHelpTopicToken(parentGroup: string | null, token: string): string {
  const k = token.toLowerCase().trim();
  const top = resolvePositionalAlias(k);
  if (top !== k) return top;
  if (parentGroup) {
    const sub = GROUP_SUBCOMMAND_ALIASES[parentGroup]?.[k];
    if (sub) return sub;
  }
  return token;
}

/** Normalizes argv before Commander: positional aliases; short flags → long. */
export function preprocessArgv(argv: string[]): string[] {
  const aliasedPositional = rewritePositionalCommandAliases(argv);
  return expandArgvShortFlags(aliasedPositional);
}
