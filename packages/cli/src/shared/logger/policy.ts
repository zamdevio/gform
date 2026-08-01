import type { CliRunOptions } from "../run-options.js";

export type LogGate =
  | "info"
  | "notice"
  | "warn"
  | "detail"
  | "tip"
  | "verbose"
  | "debug"
  | "banner"
  | "decorative"
  | "primary";

export type LoggerMask = Partial<CliRunOptions>;

export function canPrintCommandBanner(run: CliRunOptions): boolean {
  return !run.json && !run.silent;
}

export function canPrintDecorative(run: CliRunOptions): boolean {
  return !run.json && !run.quiet && !run.silent;
}

export function canPrintInfo(run: CliRunOptions): boolean {
  return !run.json && !run.quiet && !run.silent;
}

export function canPrintNotice(run: CliRunOptions): boolean {
  return canPrintInfo(run);
}

export function canPrintWarn(run: CliRunOptions): boolean {
  return !run.json && !run.silent;
}

export function canPrintDetail(run: CliRunOptions): boolean {
  return !run.json && !run.quiet && !run.silent;
}

export function canPrintTip(run: CliRunOptions): boolean {
  return canPrintDetail(run);
}

export function canPrintVerbose(run: CliRunOptions): boolean {
  return !run.json && !run.silent;
}

export function canPrintDebug(run: CliRunOptions): boolean {
  return run.debug && !run.json && !run.silent;
}

export function canPrintPrimary(run: CliRunOptions): boolean {
  return !run.json && !run.silent;
}

export function canEmit(run: CliRunOptions, gate: LogGate): boolean {
  switch (gate) {
    case "info":
      return canPrintInfo(run);
    case "notice":
      return canPrintNotice(run);
    case "warn":
      return canPrintWarn(run);
    case "detail":
      return canPrintDetail(run);
    case "tip":
      return canPrintTip(run);
    case "verbose":
      return canPrintVerbose(run);
    case "debug":
      return canPrintDebug(run);
    case "banner":
      return canPrintCommandBanner(run);
    case "decorative":
      return canPrintDecorative(run);
    case "primary":
      return canPrintPrimary(run);
    default:
      return false;
  }
}

export function resolveRun(base: CliRunOptions, mask?: LoggerMask): CliRunOptions {
  return mask ? { ...base, ...mask } : base;
}
