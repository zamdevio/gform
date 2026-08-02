import { getCliRunOptions } from "../run-options.js";
import { style } from "../style.js";
import type { CliRunOptions } from "../../types/run/index.js";
import type { LogFormatOptions, LoggerMask } from "../../types/logger/index.js";
import { line, tipLine, verboseLine, stepLine } from "./format.js";
import { canEmit, resolveRun } from "./policy.js";

function baseRun(run?: CliRunOptions): CliRunOptions {
  return run ?? getCliRunOptions();
}

function effective(run: CliRunOptions | undefined, mask?: LoggerMask): CliRunOptions {
  return resolveRun(baseRun(run), mask);
}

function logFormat(run: CliRunOptions): LogFormatOptions {
  return {
    noLogChannel: Boolean(run.noLogChannel),
    noLogPrefix: Boolean(run.noLogPrefix),
  };
}

/**
 * Process-wide CLI logger — `[gform] [info] …` channels with quiet/silent/json gates.
 */
export const logger = {
  info(msg: string, run?: CliRunOptions, mask?: LoggerMask): void {
    const r = effective(run, mask);
    if (!canEmit(r, "info")) return;
    console.log(line("info", msg, logFormat(r)));
  },

  /** `[gform] [notice] …` — warn-styled (stderr) but respects the info/notice gate. */
  notice(msg: string, run?: CliRunOptions, mask?: LoggerMask): void {
    const r = effective(run, mask);
    if (!canEmit(r, "notice")) return;
    console.warn(line("notice", msg, logFormat(r)));
  },

  /** Green success — same gate as notice/info. */
  success(msg: string, run?: CliRunOptions, mask?: LoggerMask): void {
    const r = effective(run, mask);
    if (!canEmit(r, "notice")) return;
    // Thin check (U+2713) — reads cleaner in TTY than heavy ✔
    console.log(line("notice", `${style.ok("✓")} ${msg}`, logFormat(r)));
  },

  warn(msg: string, run?: CliRunOptions, mask?: LoggerMask): void {
    const r = effective(run, mask);
    if (!canEmit(r, "warn")) return;
    console.warn(line("warn", msg, logFormat(r)));
  },

  err(msg: string, run?: CliRunOptions): void {
    const r = baseRun(run);
    console.error(line("error", msg, logFormat(r)));
  },

  tip(msg: string, run?: CliRunOptions, mask?: LoggerMask): void {
    const r = effective(run, mask);
    if (!canEmit(r, "tip")) return;
    console.log(tipLine(msg, logFormat(r)));
  },

  detail(msg: string, run?: CliRunOptions, mask?: LoggerMask): void {
    const r = effective(run, mask);
    if (!canEmit(r, "detail")) return;
    console.log(style.dim(msg));
  },

  verbose(msg: string, run?: CliRunOptions, mask?: LoggerMask): void {
    const r = effective(run, mask);
    if (!canEmit(r, "verbose")) return;
    console.log(verboseLine(msg, true, logFormat(r)));
  },

  debug(msg: string, run?: CliRunOptions, mask?: LoggerMask): void {
    const r = effective(run, mask);
    if (!canEmit(r, "debug")) return;
    console.error(line("debug", msg, logFormat(r)));
  },

  step(
    index: number,
    total: number,
    msg: string,
    run?: CliRunOptions,
    mask?: LoggerMask,
    layer?: { runIndex?: number | null; runTotal?: number | null },
  ): void {
    const r = effective(run, mask);
    if (!canEmit(r, "info")) return;
    console.log(stepLine(index, total, msg, logFormat(r), layer));
  },
};
