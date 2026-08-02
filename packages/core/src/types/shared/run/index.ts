/**
 * Run / emit event contract — hosts (CLI) subscribe; core never writes console.
 */

export type OperationId =
  | "run"
  | "verify"
  | "inspect"
  | "init"
  | "list"
  | "add"
  | "rename"
  | "edit"
  | "delete"
  | "clean"
  | "auth"
  | "browsers"
  | "doctor"
  | "policies"
  | "version"
  | "help"
  | "gform";

export type RunEventBase = {
  op: OperationId;
  runId?: string;
};

export type RunMessageLevel = "detail" | "info" | "notice" | "tip" | "warn" | "error";
export type RunMessageChannel = "default" | "verbose" | "step";

export type RunMessageEvent = RunEventBase & {
  type: "run.message";
  at: number;
  level: RunMessageLevel;
  channel?: RunMessageChannel;
  message: string;
  data?: Record<string, string | number | boolean | null>;
};

/** Discriminated union — expand with started/completed as ops adopt them. */
export type RunEvent = RunMessageEvent;

export type RunEmitter = (event: RunEvent) => void;
