import { Help, type Command } from "commander";
import {
  injectCommandAliasesIntoHelp,
  resolveHelpTopicToken,
} from "../argv/index.js";
import { commandBannerWasPrinted } from "./banner.js";
import { header } from "./ansi.js";
import {
  CLI_NAME,
  CLI_ROOT_TAGLINE,
  commandSubtitle,
} from "./constants/index.js";
import { formatCommandHelpExtras } from "./help/command.js";
import { canPrintCommandBanner } from "./logger/policy.js";
import { getCliRunOptions } from "./run-options.js";
import { style } from "./style.js";

const SECTION_HEADER =
  /^(Options|Commands|Arguments|Global Options|Workflows|Examples|Related|Notes):$/;
const HELP_ROW = /^(\s{2})(.+?)(\s{2,})(.*)$/;
const DEFAULT_NOTE = /\(default:[^)]+\)/g;
const DOCS_LINE = /^Documentation:\s+(.+)$/i;

type HelpSection =
  | "none"
  | "arguments"
  | "options"
  | "commands"
  | "global-options"
  | "workflows"
  | "examples"
  | "related"
  | "notes";

function helpCommandPath(cmd: Command): string {
  const parts: string[] = [];
  let cur: Command | null | undefined = cmd;
  while (cur && cur.parent) {
    parts.unshift(cur.name());
    cur = cur.parent;
  }
  if (parts[0] === CLI_NAME) parts.shift();
  return parts.join(" ");
}

function styleCommandHelpTerm(term: string): string {
  const t = term.trim();
  const m = /^([a-z][\w-]*)([\s\S]*)$/i.exec(t);
  if (!m) return style.bold(style.ok(term));
  const name = m[1]!;
  const rest = m[2] ?? "";
  if (!rest.trim()) return style.bold(style.ok(name));
  const restStyled = rest.replace(/(\[[^\]]+\]|<[^>]+>)/g, (seg) => style.dim(style.accent(seg)));
  return `${style.bold(style.ok(name))}${restStyled}`;
}

/** Colorize one Examples line: cyan binary, white subcommand/args, dim flags. */
function styleExampleLine(raw: string): string {
  const tokens = raw.trim().split(/\s+/);
  if (!tokens.length) return "";
  const out: string[] = [];
  let i = 0;
  if (tokens[0] === CLI_NAME) {
    out.push(style.bold(style.accent(tokens[0]!)));
    i = 1;
  }
  while (i < tokens.length && !tokens[i]!.startsWith("-")) {
    out.push(style.bold(style.white(tokens[i]!)));
    i += 1;
  }
  while (i < tokens.length) {
    out.push(style.dim(tokens[i]!));
    i += 1;
  }
  return `  ${out.join(" ")}`;
}

export function configureCliHelp(program: Command): void {
  program.configureHelp({
    formatHelp(cmd: Command, helper: Help) {
      const raw = Help.prototype.formatHelp.call(helper, cmd, helper);
      const withAliases = injectCommandAliasesIntoHelp(raw, cmd, CLI_NAME);
      const extras = formatCommandHelpExtras(cmd);
      const colored = colorizeHelpText(extras ? `${withAliases}${extras}` : withAliases);
      const path = helpCommandPath(cmd);
      const title =
        cmd.parent === null || cmd.name() === CLI_NAME
          ? CLI_NAME
          : `${CLI_NAME} ${path || cmd.name()}`;
      const subtitle =
        cmd.parent === null || cmd.name() === CLI_NAME
          ? CLI_ROOT_TAGLINE
          : commandSubtitle(path || cmd.name(), () => cmd.description());
      const body = colored.endsWith("\n") ? colored : `${colored}\n`;
      // preAction may already have drawn the box (e.g. bare `gform run` → outputHelp).
      if (!canPrintCommandBanner(getCliRunOptions()) || commandBannerWasPrinted()) {
        return `\n${body}`;
      }
      return `\n${header(title, { subtitle })}\n\n${body}`;
    },
  });
}

export function colorizeHelpText(text: string): string {
  const lines = text.split("\n");
  const out: string[] = [];
  let section: HelpSection = "none";
  for (const line of lines) {
    if (line.startsWith("Usage:")) {
      out.push(styleUsageLine(line));
      continue;
    }
    const docs = DOCS_LINE.exec(line.trim());
    if (docs) {
      out.push(`${style.dim("Documentation:")} ${style.accent(docs[1]!.trim())}`);
      section = "none";
      continue;
    }
    if (SECTION_HEADER.test(line)) {
      if (line === "Commands:") section = "commands";
      else if (line === "Options:") section = "options";
      else if (line === "Arguments:") section = "arguments";
      else if (line === "Global Options:") section = "global-options";
      else if (line === "Workflows:") section = "workflows";
      else if (line === "Examples:") section = "examples";
      else if (line === "Related:") section = "related";
      else if (line === "Notes:") section = "notes";
      else section = "none";
      out.push(style.bold(style.magenta(line)));
      continue;
    }
    if (line === "") {
      section = "none";
      out.push("");
      continue;
    }
    if (section === "workflows" && /^\s{2}\S/.test(line)) {
      out.push(`  ${style.dim(line.trim())}`);
      continue;
    }
    if (section === "examples" && /^\s{2}\S/.test(line)) {
      out.push(styleExampleLine(line));
      continue;
    }
    if (section === "related" && /^\s{2}\S/.test(line)) {
      const parts = line.trim().split(/\s+·\s+/);
      const styled = parts
        .map((part) => styleCommandHelpTerm(part.trim()))
        .join(style.dim("  ·  "));
      out.push(`  ${styled}`);
      continue;
    }
    if (section === "notes" && /^\s{2}\S/.test(line)) {
      out.push(`  ${style.dim(line.trim())}`);
      continue;
    }
    const row = HELP_ROW.exec(line);
    if (row) {
      const [, indent, termRaw, gap, desc] = row;
      const term = termRaw.trimEnd();
      const looksLikeFlagOrCommand =
        /^-/.test(term) ||
        term.includes("|") ||
        term.includes(",") ||
        /^\[[^\]]+\]/.test(term.trimStart()) ||
        (section === "commands" && /^[a-z]/i.test(term.trimStart()));
      if (looksLikeFlagOrCommand) {
        out.push(`${indent}${styleTerm(term, section)}${gap}${styleDescription(desc)}`);
        continue;
      }
    }
    out.push(styleDescription(line));
  }
  return out.join("\n");
}

function styleUsageLine(line: string): string {
  const rest = line.slice("Usage:".length).trimStart();
  const tokens = rest.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let i = 0;
  if (tokens[0] === CLI_NAME) {
    out.push(style.bold(style.accent(tokens[0]!)));
    i = 1;
  }
  while (i < tokens.length) {
    out.push(style.dim(style.white(tokens[i]!)));
    i += 1;
  }
  const body = out.length ? out.join(" ") : style.dim(style.white(rest));
  return `${style.bold(style.magenta("Usage:"))} ${body}`;
}

function styleTerm(term: string, section: HelpSection): string {
  if (/^-/.test(term)) {
    return term
      .split(/(,\s+|\|)/g)
      .map((part) => {
        if (part === "|" || part.trim() === ",") return style.dim(part);
        if (/^\s*,\s*$/.test(part)) return style.dim(part);
        return style.accent(part);
      })
      .join("");
  }
  if (section === "commands") {
    const aliasComma = /^([\w-]+),\s*(.+)$/.exec(term.trim());
    if (aliasComma) {
      return `${style.dim(aliasComma[1]!)}${style.dim(", ")}${styleCommandHelpTerm(aliasComma[2]!)}`;
    }
  }
  if (term.includes("|")) {
    return term
      .split("|")
      .map((part, idx) => (idx === 0 ? style.bold(style.ok(part)) : style.ok(part)))
      .join(style.dim("|"));
  }
  if (/^\[/.test(term.trimStart())) {
    return style.warn(term);
  }
  if (section === "commands") {
    const t = term.trim();
    if (/^[a-z][\w-]*(?:\s+(?:\[[^\]]+\]|<[^>]+>))*$/i.test(t)) {
      return styleCommandHelpTerm(term);
    }
  }
  return style.accent(term);
}

function styleDescription(desc: string): string {
  if (!desc) return "";
  const pieces = desc.split(DEFAULT_NOTE);
  const matches = desc.match(DEFAULT_NOTE) ?? [];
  let out = "";
  for (let i = 0; i < pieces.length; i += 1) {
    out += style.dim(pieces[i] ?? "");
    if (i < matches.length) out += style.warn(matches[i]!);
  }
  return out;
}

export function help(program: Command, commandPath?: string): void {
  if (!commandPath?.trim()) {
    program.outputHelp();
    return;
  }
  const parts = commandPath
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  let cur: Command | undefined = program;
  let parentGroup: string | null = null;
  for (const p of parts) {
    if (!cur) break;
    const resolved = resolveHelpTopicToken(parentGroup, p);
    const found: Command | undefined = cur.commands.find(
      (c) => c.name() === resolved || c.name() === p,
    );
    if (!found) {
      console.error(`Unknown command: ${commandPath}`);
      program.outputHelp();
      process.exitCode = 1;
      return;
    }
    parentGroup = found.name();
    cur = found;
  }
  if (cur && cur !== program) {
    console.log(cur.helpInformation());
    return;
  }
  program.outputHelp();
}
