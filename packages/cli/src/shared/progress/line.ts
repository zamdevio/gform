import { truncateToDisplayWidth } from "../ansi.js";
import type { RunEmitter, RunEvent } from "@zamdevio/gform-core";
import { formatMoreHiddenMessage } from "../listing/format.js";
import { style } from "../style.js";
import { rewindStderrForRedraw } from "./cursor.js";
import { formatSubmitParen } from "./format.js";
import { forceShowCursor, hideCursor, showCursor } from "./terminal.js";
import type {
  BatchProgressPhase,
  BatchStatusLineOptions,
  WorkerSlot,
} from "../../types/progress/index.js";

const HEARTBEAT_MS = 250;

type State = {
  form: string;
  total: number;
  concurrency: number;
  ok: number;
  fail: number;
  skip: number;
  abort: number;
  active: number;
  startedAt: number;
  slots: WorkerSlot[];
  /** When set, summary elapsed freezes (blue) and shows delay countdown. */
  delayUntil: number | null;
  delayFrozenElapsedMs: number | null;
  delayNextRun: number | null;
};

function isBatchEvent(event: RunEvent): event is RunEvent & {
  data: Record<string, string | number | boolean | null>;
} {
  return (
    event.type === "run.message" &&
    event.data != null &&
    event.data.batch === true &&
    typeof event.data.phase === "string"
  );
}

/** Progress-only ok tick — do not print as a normal log line. */
export function isLiveProgressOnlyEvent(event: RunEvent): boolean {
  return (
    isBatchEvent(event) &&
    event.data.phase === "ok" &&
    event.channel === "verbose"
  );
}

function isRunFinishedEvent(event: RunEvent): boolean {
  return (
    event.type === "run.message" &&
    event.data != null &&
    event.data.runFinished === true
  );
}

function isBatchSummaryEvent(event: RunEvent): boolean {
  return (
    event.type === "run.message" &&
    event.data != null &&
    event.data.batchSummary === true
  );
}

/** Live mode hushes scrolling spam; worker rows + summary carry the signal. */
export function shouldHushLiveLog(event: RunEvent): boolean {
  if (event.type !== "run.message") return false;
  if (event.data?.keepOpenWait === true) return false;
  if (isLiveProgressOnlyEvent(event)) return true;
  if (isRunFinishedEvent(event)) return true;
  if (isBatchSummaryEvent(event)) return true;
  if (event.channel === "step") return true;
  if (event.level === "info") return true;
  // Soft notices + debug → worker slot (or silent without -d), not scroll spam.
  if (event.level === "notice") return true;
  if (event.channel === "verbose" || event.level === "detail") return true;
  return false;
}

function formatElapsed(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m${String(s).padStart(2, "0")}s`;
}

/** Countdown-friendly remaining delay (tenths while under 10s). */
function formatDelayLeft(ms: number): string {
  const left = Math.max(0, ms);
  if (left >= 10_000) return formatElapsed(left);
  if (left < 1000) return `${Math.max(1, Math.ceil(left / 100)) * 100}ms`;
  return `${(left / 1000).toFixed(1)}s`;
}

function completedCount(state: State): number {
  return Math.min(state.total, state.ok + state.fail + state.skip + state.abort);
}

function emptySlot(): WorkerSlot {
  return { runIndex: null, status: "idle", detail: "", debugLine: null };
}

function claimSlot(slots: WorkerSlot[], runIndex: number): WorkerSlot {
  const existing = slots.find((s) => s.runIndex === runIndex && s.status === "active");
  if (existing) return existing;
  const idle = slots.find((s) => s.status === "idle");
  if (idle) {
    idle.runIndex = runIndex;
    idle.status = "active";
    idle.detail = "starting";
    idle.debugLine = null;
    return idle;
  }
  const reuse = slots.find((s) => s.status !== "active");
  if (reuse) {
    reuse.runIndex = runIndex;
    reuse.status = "active";
    reuse.detail = "starting";
    reuse.debugLine = null;
    return reuse;
  }
  const first = slots[0]!;
  first.runIndex = runIndex;
  first.status = "active";
  first.detail = "starting";
  first.debugLine = null;
  return first;
}

function findSlot(slots: WorkerSlot[], runIndex: number): WorkerSlot | undefined {
  return slots.find((s) => s.runIndex === runIndex);
}

/** Nested `-d` breadcrumb under a worker — pnpm-style tree hook. */
function formatDebugChildLine(text: string): string {
  const clipped = text.length > 88 ? `${text.slice(0, 85)}…` : text;
  return `${style.debugMark("└──")} ${style.dim(clipped)}`;
}

/** Worker row (+ optional nested debug line). */
function linesForSlot(slot: WorkerSlot, total: number): string[] {
  const main = formatSlotLine(slot, total);
  if (slot.debugLine && slot.status !== "idle") {
    return [main, formatDebugChildLine(slot.debugLine)];
  }
  return [main];
}

function formatSlotLine(slot: WorkerSlot, total: number): string {
  if (slot.status === "idle" || slot.runIndex == null) {
    return `${style.dim("·")}  ${style.dim("idle")}`;
  }
  const idx = style.dim(`${slot.runIndex}/${total}`);
  switch (slot.status) {
    case "active":
      return `${style.accent("▸")}  ${idx}  ${slot.detail || style.dim("…")}`;
    case "paused":
      return `${style.warn("⏸")}  ${idx}  ${slot.detail || style.warn("paused · waiting for Enter")}`;
    case "delaying":
      return `${style.blue("…")}  ${idx}  ${slot.detail || style.blue("delaying")}`;
    case "ok":
      return `${style.ok("✓")}  ${idx}  ${slot.detail || formatSubmitParen("ok")}`;
    case "fail":
      return `${style.err("✗")}  ${idx}  ${slot.detail || style.err("failed")}`;
    case "skip":
      return `${style.warn("⊘")}  ${idx}  ${slot.detail || style.warn("skipped")}`;
    case "abort":
      return `${style.warn("⊗")}  ${idx}  ${slot.detail || style.warn("aborted")}`;
    default:
      return `${style.dim("·")}  ${idx}`;
  }
}

function formatSummary(state: State): string {
  const done = completedCount(state);
  const workers =
    state.concurrency > 1
      ? `${state.concurrency} workers`
      : "1 worker";
  const now = Date.now();
  const delaying =
    state.delayUntil != null && now < state.delayUntil;
  const elapsedMs = delaying && state.delayFrozenElapsedMs != null
    ? state.delayFrozenElapsedMs
    : now - state.startedAt;
  const elapsed = delaying
    ? style.blue(formatElapsed(elapsedMs))
    : style.dim(formatElapsed(elapsedMs));
  const parts = [
    style.dim("gform run"),
    style.bold(style.blue(state.form)),
    style.dim("·"),
    `${done}/${state.total}`,
    style.dim("·"),
    `${style.ok(`✓${state.ok}`)} ${style.err(`✗${state.fail}`)} ${style.warn(`⊘${state.skip}`)}${
      state.abort ? ` ${style.warn(`⊗${state.abort}`)}` : ""
    }`,
    style.dim("·"),
    style.dim(workers),
    style.dim("·"),
    elapsed,
  ];
  if (delaying && state.delayUntil != null) {
    const left = Math.max(0, state.delayUntil - now);
    parts.push(
      style.dim("·"),
      style.blue(`delaying ${formatDelayLeft(left)}`),
    );
  }
  return parts.join(" ");
}

function runIndexFromData(data: Record<string, string | number | boolean | null> | undefined): number | null {
  if (!data) return null;
  if (typeof data.runIndex === "number") return data.runIndex;
  return null;
}

function detailFromStep(event: RunEvent): string {
  const msg = event.message.replace(/^\[run \d+\/\d+\]\s*/, "").trim();
  return msg || "…";
}

function fitLineToTerminal(line: string): string {
  const cols = process.stderr.columns;
  if (!Number.isFinite(cols) || !cols || cols <= 2) return line;
  return truncateToDisplayWidth(line, cols - 1);
}

function slotLimit(opts: BatchStatusLineOptions, concurrency: number): number {
  if (opts.full) return concurrency;
  const top = opts.top ?? 10;
  return Math.max(1, Math.min(concurrency, top));
}

/**
 * Live worker panel: one stderr row per concurrency slot (+ listing cap) + summary.
 * Hushes info/step/finish spam; warn/error still print (panel clears around them).
 */
export function createBatchStatusLine(opts: BatchStatusLineOptions): {
  wrap: (next: RunEmitter) => RunEmitter;
  clear: () => void;
  done: () => void;
} {
  const concurrency = Math.max(1, opts.concurrency);
  const state: State = {
    form: opts.form,
    total: Math.max(1, opts.total),
    concurrency,
    ok: 0,
    fail: 0,
    skip: 0,
    abort: 0,
    active: 0,
    startedAt: Date.now(),
    slots: Array.from({ length: concurrency }, () => emptySlot()),
    delayUntil: null,
    delayFrozenElapsedMs: null,
    delayNextRun: null,
  };

  let paintedLineCount = 0;
  let finished = false;
  let cursorHidden = false;
  let suspendPaint = false;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let exitHooked = false;

  const ensureCursorHidden = (): void => {
    if (cursorHidden || !process.stderr.isTTY) return;
    process.stderr.write(hideCursor());
    cursorHidden = true;
  };

  const restoreCursor = (): void => {
    if (!cursorHidden) return;
    process.stderr.write(showCursor());
    cursorHidden = false;
  };

  const reclaimBlock = (): void => {
    if (paintedLineCount <= 0) return;
    rewindStderrForRedraw(paintedLineCount);
    paintedLineCount = 0;
  };

  const emergencyTeardown = (): void => {
    stopHeartbeat();
    reclaimBlock();
    forceShowCursor();
    cursorHidden = false;
  };

  const onSuspend = (): void => {
    // Ctrl+Z — clear panel + show cursor so the shell prompt isn't haunted.
    emergencyTeardown();
  };

  const clear = (): void => {
    if (!opts.enabled) return;
    reclaimBlock();
  };

  const paint = (): void => {
    if (!opts.enabled || finished || suspendPaint) return;
    ensureCursorHidden();
    const now = Date.now();
    if (state.delayUntil != null) {
      if (now >= state.delayUntil) {
        state.delayUntil = null;
        state.delayFrozenElapsedMs = null;
        for (const s of state.slots) {
          if (s.status === "delaying") {
            s.status = "idle";
            s.runIndex = null;
            s.detail = "";
            s.debugLine = null;
          }
        }
      } else {
        const left = formatDelayLeft(state.delayUntil - now);
        for (const s of state.slots) {
          if (s.status === "delaying") {
            s.detail = style.blue(`delaying ${left} (-D)`);
          }
        }
      }
    }
    const limit = slotLimit(opts, state.slots.length);
    const shown = state.slots.slice(0, limit);
    const hidden = Math.max(0, state.slots.length - shown.length);
    const lines = [
      ...shown.flatMap((s) => linesForSlot(s, state.total)),
      ...(hidden > 0
        ? [style.dim(formatMoreHiddenMessage(hidden, state.slots.length))]
        : []),
      formatSummary(state),
    ];
    reclaimBlock();
    for (const line of lines) {
      process.stderr.write(`\x1b[K${fitLineToTerminal(line)}\n`);
    }
    paintedLineCount = lines.length;
  };

  const observe = (event: RunEvent): void => {
    if (event.type !== "run.message") return;

    const stepRun = runIndexFromData(event.data ?? undefined);
    if (event.data?.assistPause === true && stepRun != null) {
      const slot = findSlot(state.slots, stepRun) ?? claimSlot(state.slots, stepRun);
      slot.status = "paused";
      const why =
        typeof event.data.assistReason === "string" ? event.data.assistReason : "assist";
      slot.detail = style.warn(`paused · ${why} · press Enter`);
      return;
    }
    if (event.data?.assistResume === true && stepRun != null) {
      const slot = findSlot(state.slots, stepRun);
      if (slot) {
        slot.status = "active";
        slot.detail = style.dim("resumed");
      }
      return;
    }
    if (event.channel === "step" && stepRun != null) {
      const slot = findSlot(state.slots, stepRun) ?? claimSlot(state.slots, stepRun);
      if (slot.status === "active" || slot.status === "paused") {
        slot.status = "active";
        slot.detail = detailFromStep(event);
      }
      return;
    }
    // Debug breadcrumbs → nested `└──` line under the worker (not a scrolling log).
    if (
      (event.channel === "verbose" || event.level === "detail") &&
      stepRun != null &&
      !isLiveProgressOnlyEvent(event)
    ) {
      const slot = findSlot(state.slots, stepRun) ?? claimSlot(state.slots, stepRun);
      if (slot.status === "active" || slot.status === "paused") {
        const body = String(event.message ?? "")
          .replace(/^\[run \d+\/\d+\]\s*/, "")
          .replace(/^step \d+\/\d+\s*/, "")
          .trim();
        slot.debugLine = body || null;
      }
      return;
    }
    if (
      event.level === "info" &&
      stepRun != null &&
      typeof event.message === "string" &&
      /Opening\b/i.test(event.message)
    ) {
      const slot = findSlot(state.slots, stepRun) ?? claimSlot(state.slots, stepRun);
      if (slot.status === "active") slot.detail = style.dim("opening");
      return;
    }

    if (isRunFinishedEvent(event) && event.data) {
      const ri = runIndexFromData(event.data);
      const submit = typeof event.data.submit === "string" ? event.data.submit : "ok";
      if (ri != null) {
        const slot = findSlot(state.slots, ri);
        if (slot) {
          slot.status = "ok";
          slot.detail = formatSubmitParen(submit);
          slot.debugLine = null;
        }
      }
      return;
    }

    if (!isBatchEvent(event)) return;
    const phase = String(event.data.phase) as BatchProgressPhase;
    const runIndex = runIndexFromData(event.data);
    if (typeof event.data.total === "number" && event.data.total > 0) {
      state.total = event.data.total;
    }

    switch (phase) {
      case "delay": {
        const delayMs =
          typeof event.data.delayMs === "number" ? event.data.delayMs : 0;
        state.delayFrozenElapsedMs = Date.now() - state.startedAt;
        state.delayUntil = Date.now() + Math.max(0, delayMs);
        state.delayNextRun = runIndex;
        if (runIndex != null) {
          const slot =
            findSlot(state.slots, runIndex) ?? claimSlot(state.slots, runIndex);
          slot.status = "delaying";
          slot.detail = style.blue("delaying (-D)");
          slot.debugLine = null;
        }
        break;
      }
      case "delay-done": {
        state.delayUntil = null;
        state.delayFrozenElapsedMs = null;
        state.delayNextRun = null;
        if (runIndex != null) {
          const slot = findSlot(state.slots, runIndex);
          if (slot && slot.status === "delaying") {
            slot.status = "idle";
            slot.runIndex = null;
            slot.detail = "";
            slot.debugLine = null;
          }
        }
        break;
      }
      case "start": {
        state.delayUntil = null;
        state.delayFrozenElapsedMs = null;
        state.delayNextRun = null;
        state.active += 1;
        if (runIndex != null) claimSlot(state.slots, runIndex);
        break;
      }
      case "ok": {
        state.active = Math.max(0, state.active - 1);
        state.ok += 1;
        if (runIndex != null) {
          const slot = findSlot(state.slots, runIndex) ?? claimSlot(state.slots, runIndex);
          slot.status = "ok";
          if (!slot.detail) slot.detail = formatSubmitParen("ok");
          slot.debugLine = null;
        }
        break;
      }
      case "fail": {
        state.active = Math.max(0, state.active - 1);
        state.fail += 1;
        if (runIndex != null) {
          const slot = findSlot(state.slots, runIndex) ?? claimSlot(state.slots, runIndex);
          slot.status = "fail";
          slot.detail = style.err("failed");
          slot.debugLine = null;
        }
        break;
      }
      case "skip": {
        state.skip += 1;
        if (runIndex != null) {
          const slot = claimSlot(state.slots, runIndex);
          slot.status = "skip";
          slot.detail = style.warn("skipped");
          slot.debugLine = null;
        }
        break;
      }
      case "abort": {
        state.active = Math.max(0, state.active - 1);
        state.abort += 1;
        if (runIndex != null) {
          const slot = findSlot(state.slots, runIndex) ?? claimSlot(state.slots, runIndex);
          slot.status = "abort";
          slot.detail = style.warn("aborted");
          slot.debugLine = null;
        }
        break;
      }
      default:
        break;
    }
  };

  const stopHeartbeat = (): void => {
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = undefined;
    }
  };

  const startHeartbeat = (): void => {
    if (!opts.enabled || heartbeat || finished) return;
    heartbeat = setInterval(() => {
      if (finished || suspendPaint) return;
      paint();
    }, HEARTBEAT_MS);
    heartbeat.unref?.();
  };

  const detachSignals = (): void => {
    process.off("SIGINT", emergencyTeardown);
    process.off("SIGTERM", emergencyTeardown);
    process.off("SIGTSTP", onSuspend);
    if (exitHooked) {
      process.off("exit", emergencyTeardown);
      exitHooked = false;
    }
  };

  const done = (): void => {
    if (finished) {
      reclaimBlock();
      restoreCursor();
      return;
    }
    finished = true;
    stopHeartbeat();
    detachSignals();
    reclaimBlock();
    restoreCursor();
  };

  const wrap = (next: RunEmitter): RunEmitter => {
    if (!opts.enabled) return next;
    process.on("SIGINT", emergencyTeardown);
    process.on("SIGTERM", emergencyTeardown);
    process.on("SIGTSTP", onSuspend);
    if (!exitHooked) {
      process.on("exit", emergencyTeardown);
      exitHooked = true;
    }
    startHeartbeat();
    paint();
    return (event) => {
      // Keep-open starts after the run finishes — tear down the live panel so
      // Ctrl+C is only handled as a clean exit (not a mid-run interrupt chrome).
      if (
        event.type === "run.message" &&
        event.data != null &&
        event.data.keepOpenWait === true
      ) {
        done();
        next(event);
        return;
      }
      if (finished) {
        observe(event);
        if (!shouldHushLiveLog(event)) next(event);
        return;
      }
      const hush = shouldHushLiveLog(event);
      if (hush) {
        observe(event);
        paint();
        return;
      }
      suspendPaint = true;
      clear();
      next(event);
      observe(event);
      suspendPaint = false;
      paint();
    };
  };

  return { wrap, clear, done };
}
