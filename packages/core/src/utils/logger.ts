/**
 * Core log bridge — no chalk / no console.
 * Host (CLI) installs a {@link RunEmitter} via {@link setHostEmit}.
 */
import { emitRunMessage } from "../shared/run/index.js";
import type { OperationId, RunEmitter } from "../types/shared/run/index.js";

let hostEmit: RunEmitter | undefined;
let activeOp: OperationId = "gform";
let debugEnabled = false;
let logSink: ((line: string) => void) | undefined;

export function setHostEmit(emit?: RunEmitter): void {
  hostEmit = emit;
}

export function getHostEmit(): RunEmitter | undefined {
  return hostEmit;
}

export function setActiveOp(op: OperationId): void {
  activeOp = op;
}

export function getActiveOp(): OperationId {
  return activeOp;
}

export function setDebugEnabled(enabled: boolean): void {
  debugEnabled = enabled;
}

export function isDebugEnabled(): boolean {
  return debugEnabled;
}

export function setLogSink(sink?: (line: string) => void): void {
  logSink = sink;
}

function sink(tag: string, message: string): void {
  logSink?.(`${tag} ${message}`);
}

export const logger = {
  info(message: string) {
    emitRunMessage(hostEmit, { op: activeOp, level: "info", message });
    sink("INFO", message);
  },
  success(message: string) {
    emitRunMessage(hostEmit, { op: activeOp, level: "notice", message });
    sink("OK", message);
  },
  warn(message: string) {
    emitRunMessage(hostEmit, { op: activeOp, level: "warn", message });
    sink("WARN", message);
  },
  error(message: string) {
    emitRunMessage(hostEmit, { op: activeOp, level: "error", message });
    sink("ERR", message);
  },
  step(index: number, total: number, message: string) {
    emitRunMessage(hostEmit, {
      op: activeOp,
      level: "info",
      channel: "step",
      message,
      data: { index: index + 1, total },
    });
    sink("STEP", `${index + 1}/${total} ${message}`);
  },
  debug(message: string) {
    if (!debugEnabled) return;
    emitRunMessage(hostEmit, {
      op: activeOp,
      level: "detail",
      channel: "verbose",
      message,
    });
    sink("DBG", message);
  },
};
