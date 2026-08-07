/**
 * Core log bridge — no chalk / no console.
 * Host (CLI) installs a {@link RunEmitter} via {@link setHostEmit}.
 */
import { emitRunMessage } from "../shared/run/index.js";
import type { OperationId, RunEmitter } from "../types/shared/run/index.js";
import type { DebugLogContext } from "../types/run/index.js";

let hostEmit: RunEmitter | undefined;
let activeOp: OperationId = "gform";
let debugEnabled = false;
let logSink: ((line: string) => void) | undefined;

let debugCtx: DebugLogContext = {};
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

/** Set/clear run+step identity threaded into subsequent `logger.debug` lines. */
export function setDebugContext(ctx: DebugLogContext): void {
  debugCtx = { ...ctx };
}

export function clearDebugContext(): void {
  debugCtx = {};
}

export function getDebugContext(): DebugLogContext {
  return { ...debugCtx };
}

function sink(tag: string, message: string): void {
  logSink?.(`${tag} ${message}`);
}

function formatDebugAttribution(ctx: DebugLogContext): string {
  const parts: string[] = [];
  if (
    typeof ctx.runIndex === "number" &&
    ctx.runIndex > 0 &&
    typeof ctx.runTotal === "number" &&
    ctx.runTotal > 1
  ) {
    parts.push(`[run ${ctx.runIndex}/${ctx.runTotal}]`);
  }
  if (
    typeof ctx.stepIndex === "number" &&
    ctx.stepIndex > 0 &&
    typeof ctx.stepTotal === "number" &&
    ctx.stepTotal > 0
  ) {
    parts.push(`step ${ctx.stepIndex}/${ctx.stepTotal}`);
  }
  return parts.join(" ");
}

export const logger = {
  info(message: string, data?: Record<string, string | number | boolean | null>) {
    emitRunMessage(hostEmit, { op: activeOp, level: "info", message, data });
    sink("INFO", message);
  },
  /** Soft highlight — CLI `[notice]` without the success ✓ treatment. */
  notice(message: string, data?: Record<string, string | number | boolean | null>) {
    emitRunMessage(hostEmit, {
      op: activeOp,
      level: "notice",
      message,
      data: { softNotice: true, ...data },
    });
    sink("NOTICE", message);
  },
  success(message: string, data?: Record<string, string | number | boolean | null>) {
    emitRunMessage(hostEmit, { op: activeOp, level: "notice", message, data });
    sink("OK", message);
  },
  warn(message: string, data?: Record<string, string | number | boolean | null>) {
    emitRunMessage(hostEmit, { op: activeOp, level: "warn", message, data });
    sink("WARN", message);
  },
  error(message: string, data?: Record<string, string | number | boolean | null>) {
    emitRunMessage(hostEmit, { op: activeOp, level: "error", message, data });
    sink("ERR", message);
  },
  step(
    index: number,
    total: number,
    message: string,
    data?: Record<string, string | number | boolean | null>,
  ) {
    emitRunMessage(hostEmit, {
      op: activeOp,
      level: "info",
      channel: "step",
      message,
      data: { index: index + 1, total, ...data },
    });
    sink("STEP", `${index + 1}/${total} ${message}`);
  },
  debug(message: string) {
    if (!debugEnabled) return;
    const attr = formatDebugAttribution(debugCtx);
    const full = attr ? `${attr} ${message}` : message;
    const data: Record<string, string | number | boolean | null> = {};
    if (typeof debugCtx.runIndex === "number") data.runIndex = debugCtx.runIndex;
    if (typeof debugCtx.runTotal === "number") data.runTotal = debugCtx.runTotal;
    if (typeof debugCtx.stepIndex === "number") {
      data.stepIndex = debugCtx.stepIndex;
      data.index = debugCtx.stepIndex;
    }
    if (typeof debugCtx.stepTotal === "number") data.stepTotal = debugCtx.stepTotal;
    emitRunMessage(hostEmit, {
      op: activeOp,
      level: "detail",
      channel: "verbose",
      message: full,
      data: Object.keys(data).length ? data : undefined,
    });
    sink("DBG", full);
  },
};
