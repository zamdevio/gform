import type { Command } from "commander";
import {
  GROUP_SUBCOMMAND_ALIASES,
  POSITIONAL_COMMAND_ALIASES,
} from "../shared/constants/index.js";
import {
  commandLongToHelpShort,
  globalLongToHelpShort,
} from "./flagAliases.js";

const HELP_ROW = /^(\s{2})(.+?)(\s{2,})(.*)$/;

/** Canonical command name → positional alias shown in help (one short only). */
function rootCommandShortAliases(): Readonly<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [short, canonical] of Object.entries(POSITIONAL_COMMAND_ALIASES)) {
    out[canonical] = short;
  }
  return out;
}

function normalizeCommandTermWithAlias(
  term: string,
  reverse: Readonly<Record<string, string>>,
): string {
  const pipeIdx = term.indexOf("|");
  if (pipeIdx !== -1) {
    // Commander dual names (e.g. browsers|browser) → prefer mnemonic short if known,
    // else keep left (canonical) only — never two full names.
    const left = term.slice(0, pipeIdx);
    const base = left.split(/\s/)[0] ?? left;
    const rest = left.slice(base.length);
    const short = reverse[base];
    if (short) return `${short}, ${base}${rest}`;
    return `${base}${rest}`;
  }
  const base = term.split(/\s/)[0] ?? term;
  const short = reverse[base];
  if (!short || term.startsWith(`${short},`)) return term;
  return term.replace(base, `${short}, ${base}`);
}

function normalizeOptionTermWithAlias(
  term: string,
  longToShort: Readonly<Record<string, string>>,
): string {
  if (term.includes(",") || !term.startsWith("--")) return term;
  const m = /^(--[\w-]+)([\s\S]*)$/.exec(term);
  if (!m) return term;
  const long = m[1]!;
  const rest = m[2] ?? "";
  const short = longToShort[long];
  if (!short) return term;
  return `${short}, ${long}${rest}`;
}

function realignHelpSection(
  lines: string[],
  header: string,
  stopAt: RegExp,
): void {
  let start = -1;
  let end = lines.length;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] === header) {
      start = i + 1;
      continue;
    }
    if (start >= 0 && (lines[i] === "" || stopAt.test(lines[i]!))) {
      end = i;
      break;
    }
  }
  if (start < 0) return;

  const rows: { index: number; term: string; desc: string }[] = [];
  let maxTerm = 0;
  for (let i = start; i < end; i++) {
    const row = HELP_ROW.exec(lines[i]!);
    if (!row) continue;
    const term = row[2]!.trimEnd();
    const desc = row[4] ?? "";
    rows.push({ index: i, term, desc });
    maxTerm = Math.max(maxTerm, term.length);
  }
  const padTo = Math.max(maxTerm + 2, 22);
  for (const row of rows) {
    const gap = " ".repeat(Math.max(2, padTo - row.term.length));
    lines[row.index] = `  ${row.term}${gap}${row.desc}`;
  }
}

function injectCommandsSectionAliases(
  raw: string,
  reverse: Readonly<Record<string, string>>,
  stopAt: RegExp,
): string {
  const lines = raw.split("\n");
  let inCommands = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line === "Commands:") {
      inCommands = true;
      continue;
    }
    if (inCommands && (line === "" || stopAt.test(line))) {
      inCommands = false;
    }
    if (!inCommands) continue;
    const row = HELP_ROW.exec(line);
    if (!row) continue;
    const [, indent, termRaw, gap, desc] = row;
    const term = termRaw.trimEnd();
    if (!/^[a-z]/i.test(term)) continue;
    const nextTerm = normalizeCommandTermWithAlias(term, reverse);
    if (nextTerm !== term) {
      lines[i] = `${indent}${nextTerm}${gap}${desc}`;
    }
  }
  realignHelpSection(lines, "Commands:", stopAt);
  return lines.join("\n");
}

function injectOptionsSectionAliases(
  raw: string,
  longToShort: Readonly<Record<string, string>>,
  header: "Options:" | "Global Options:" = "Options:",
): string {
  if (!Object.keys(longToShort).length) return raw;
  const lines = raw.split("\n");
  let inOptions = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line === header) {
      inOptions = true;
      continue;
    }
    if (inOptions && (line === "" || /^(Commands|Arguments|Options|Global Options):$/.test(line))) {
      inOptions = false;
    }
    if (!inOptions) continue;
    const row = HELP_ROW.exec(line);
    if (!row) continue;
    const [, indent, termRaw, gap, desc] = row;
    const term = termRaw.trimEnd();
    if (!term.startsWith("--") && !term.startsWith("-")) continue;
    const nextTerm = normalizeOptionTermWithAlias(term, longToShort);
    if (nextTerm !== term) {
      lines[i] = `${indent}${nextTerm}${gap}${desc}`;
    }
  }
  realignHelpSection(lines, header, /^(Commands|Arguments|Options|Global Options):$/);
  return lines.join("\n");
}

/** Root program — top-level command aliases (`ver, verify`). */
export function injectRootCommandAliases(raw: string): string {
  let out = injectCommandsSectionAliases(
    raw,
    rootCommandShortAliases(),
    /^Global Options:|^Options:/,
  );
  out = injectOptionsSectionAliases(out, globalLongToHelpShort(), "Options:");
  return out;
}

/** Group parents (`run`) — subcommand aliases (`ls, list`). */
export function injectGroupSubcommandAliases(raw: string, group: string): string {
  const reverse: Record<string, string> = {};
  const subs = GROUP_SUBCOMMAND_ALIASES[group];
  if (!subs) return raw;
  for (const [short, canonical] of Object.entries(subs)) {
    reverse[canonical] = short;
  }
  let out = injectCommandsSectionAliases(raw, reverse, /^Options:|^Global Options:/);
  out = injectOptionsSectionAliases(
    out,
    { ...globalLongToHelpShort(), ...commandLongToHelpShort(group) },
    "Options:",
  );
  return out;
}

function getCommandInvocationPath(cmd: Command, rootName: string): string {
  const segments: string[] = [];
  let c: Command | null = cmd;
  while (c) {
    const n = c.name();
    if (!n || n === rootName) break;
    segments.unshift(n);
    c = c.parent;
  }
  return segments.join(" ");
}

/** Inline command/subcommand + option aliases before help colorization. */
export function injectCommandAliasesIntoHelp(
  raw: string,
  cmd: Command,
  rootName: string,
): string {
  const path = getCommandInvocationPath(cmd, rootName);
  if (path === "" || cmd.name() === rootName) {
    return injectRootCommandAliases(raw);
  }
  if (path in GROUP_SUBCOMMAND_ALIASES) {
    return injectGroupSubcommandAliases(raw, path);
  }
  let out = raw;
  const cmdFlags = {
    ...globalLongToHelpShort(),
    ...commandLongToHelpShort(path),
  };
  if (Object.keys(cmdFlags).length) {
    out = injectOptionsSectionAliases(out, cmdFlags, "Options:");
  }
  return out;
}
