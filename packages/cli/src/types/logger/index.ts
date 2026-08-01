import type { CliRunOptions } from "../run/index.js";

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

export type LogFormatOptions = {
  noLogChannel?: boolean;
  noLogPrefix?: boolean;
};

export type LogLevel =
  | "info"
  | "notice"
  | "warn"
  | "error"
  | "tip"
  | "verbose"
  | "debug";
