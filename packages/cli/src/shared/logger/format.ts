import { CLI_NAME } from "../constants/index.js";
import { style } from "../style.js";
import type { LogFormatOptions, LogLevel } from "../../types/logger/index.js";

/** Channel colors — base levels + tip/verbose/debug. */
const levelColor: Record<LogLevel, (s: string) => string> = {
  info: style.ok,
  notice: style.warn,
  warn: style.warn,
  error: style.err,
  tip: style.tip,
  verbose: style.accent,
  debug: style.magenta,
};

function joinLogParts(parts: string[]): string {
  return parts.filter((p) => p.length > 0).join(" ");
}

/** `[label]` — dim brackets, colored inner. */
export function bracketTag(label: string, color: (s: string) => string): string {
  return `${style.dim("[")}${color(label)}${style.dim("]")}`;
}

/** `[gform]` — dim brackets, bold cyan name. */
export function appPrefix(): string {
  return `${style.dim("[")}${style.bold(style.accent(CLI_NAME))}${style.dim("]")}`;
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
  layer?: { runIndex?: number | null; runTotal?: number | null },
): string {
  const parts: string[] = [];
  if (!format.noLogPrefix) parts.push(appPrefix());

  const runIndex = layer?.runIndex;
  const runTotal = layer?.runTotal;
  if (
    typeof runIndex === "number" &&
    runIndex > 0 &&
    typeof runTotal === "number" &&
    runTotal > 1
  ) {
    parts.push(
      `${style.dim("[")}${style.accent("run")}${style.dim(" ")}${style.white(`${runIndex}/${runTotal}`)}${style.dim("]")}`,
    );
  }

  parts.push(
    `${style.dim("[")}${style.blue("step")}${style.dim(" ")}${style.white(`${index}/${total}`)}${style.dim("]")}`,
  );

  // Core may still prefix `[run i/n]` — drop it once layered tags are present.
  const body = message.replace(/^\[run \d+\/\d+\]\s*/, "").trim();
  parts.push(body);
  return joinLogParts(parts);
}

/** Color `[run i/n]` / `step k/M` prefixes on debug lines (print-and-go). */
export function styleDebugAttribution(message: string): string {
  let rest = message;
  const parts: string[] = [];
  const run = /^\[run (\d+)\/(\d+)\]\s*/.exec(rest);
  if (run) {
    parts.push(
      `${style.dim("[")}${style.accent("run")}${style.dim(" ")}${style.white(`${run[1]}/${run[2]}`)}${style.dim("]")}`,
    );
    rest = rest.slice(run[0].length);
  }
  const step = /^step (\d+)\/(\d+)\s*/.exec(rest);
  if (step) {
    parts.push(
      `${style.dim("[")}${style.blue("step")}${style.dim(" ")}${style.white(`${step[1]}/${step[2]}`)}${style.dim("]")}`,
    );
    rest = rest.slice(step[0].length);
  }
  if (rest) parts.push(rest);
  return parts.join(" ");
}

/** Color `[run i/n]` prefixes on plain info lines (print-and-go). */
export function styleRunLayerMessage(message: string): string {
  return message.replace(
    /^\[run (\d+)\/(\d+)\]\s*/,
    (_m, a: string, b: string) =>
      `${style.dim("[")}${style.accent("run")}${style.dim(" ")}${style.white(`${a}/${b}`)}${style.dim("]")} `,
  );
}
