import { style } from "../style.js";
import { CLI_NAME } from "../ansi.js";

export type LogFormatOptions = {
  noLogChannel?: boolean;
  noLogPrefix?: boolean;
};

export type LogLevel = "info" | "notice" | "warn" | "error" | "tip" | "verbose" | "debug";

const levelColor: Record<LogLevel, (s: string) => string> = {
  info: style.accent,
  notice: style.ok,
  warn: style.warn,
  error: style.err,
  tip: style.tip,
  verbose: style.accent,
  debug: style.magenta,
};

function joinLogParts(parts: string[]): string {
  return parts.filter(Boolean).join(" ");
}

function appPrefix(): string {
  return style.dim(`[${CLI_NAME}]`);
}

function bracketTag(tag: string, color: (s: string) => string): string {
  return color(`[${tag}]`);
}

function formatTaggedLine(
  channel: string,
  channelColor: (s: string) => string,
  message: string,
  format: LogFormatOptions,
): string {
  const parts: string[] = [];
  if (!format.noLogPrefix) parts.push(appPrefix());
  if (!format.noLogChannel) parts.push(bracketTag(channel, channelColor));
  parts.push(message);
  return joinLogParts(parts);
}

/** `[gform] [level] message` */
export function line(level: LogLevel, message: string, format: LogFormatOptions = {}): string {
  return formatTaggedLine(level, levelColor[level], message, format);
}

export function tipLine(message: string, format: LogFormatOptions = {}): string {
  return formatTaggedLine("tip", style.tip, message, format);
}

export function verboseLine(
  message: string,
  dimBody = true,
  format: LogFormatOptions = {},
): string {
  const body = dimBody ? style.dim(message) : message;
  if (format.noLogPrefix && format.noLogChannel) return body;
  const tag = format.noLogChannel ? "" : bracketTag("verbose", style.accent);
  const prefix = format.noLogPrefix ? "" : appPrefix();
  return joinLogParts([prefix, tag, body]);
}

export function stepLine(
  index: number,
  total: number,
  message: string,
  format: LogFormatOptions = {},
): string {
  const mark = style.dim(`[${index}/${total}]`);
  const parts: string[] = [];
  if (!format.noLogPrefix) parts.push(appPrefix());
  if (!format.noLogChannel) parts.push(mark);
  else parts.push(mark);
  parts.push(message);
  return joinLogParts(parts);
}
