import type { RunEmitter, RunEvent } from "@zamdevio/gform-core";
import { style } from "../style.js";
import { clearStderrLines, rewindStderrForRedraw } from "./cursor.js";
import { formatSubmitParen } from "./format-finished.js";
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

/** Live mode hushes scrolling spam; worker rows + summary carry the signal. */
export function shouldHushLiveLog(event: RunEvent): boolean {
  if (event.type !== "run.message") return false;
  if (isLiveProgressOnlyEvent(event)) return true;
  if (isRunFinishedEvent(event)) return true;
  if (event.channel === "step") return true;
  if (event.level === "info") return true;
  return false;
}

function formatElapsed(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m${String(s).padStart(2, "0")}s`;
}

function completedCount(state: State): number {
  return Math.min(state.total, state.ok + state.fail + state.skip + state.abort);
}

function emptySlot(): WorkerSlot {
  return { runIndex: null, status: "idle", detail: "" };
}

function claimSlot(slots: WorkerSlot[], runIndex: number): WorkerSlot {
  const existing = slots.find((s) => s.runIndex === runIndex && s.status === "active");
  if (existing) return existing;
  const idle = slots.find((s) => s.status === "idle");
  if (idle) {
    idle.runIndex = runIndex;
    idle.status = "active";
    idle.detail = "starting";
    return idle;
  }
  const reuse = slots.find((s) => s.status !== "active");
  if (reuse) {
    reuse.runIndex = runIndex;
    reuse.status = "active";
    reuse.detail = "starting";
    return reuse;
  }
  // All busy — attach to first (shouldn't happen if concurrency matches pool).
  const first = slots[0]!;
  first.runIndex = runIndex;
  first.status = "active";
  first.detail = "starting";
  return first;
}

function findSlot(slots: WorkerSlot[], runIndex: number): WorkerSlot | undefined {
  return slots.find((s) => s.runIndex === runIndex);
}

function formatSlotLine(slot: WorkerSlot, total: number): string {
  if (slot.status === "idle" || slot.runIndex == null) {
    return `${style.dim("·")}  ${style.dim("idle")}`;
  }
  const idx = style.dim(`${slot.runIndex}/${total}`);
  switch (slot.status) {
    case "active":
      return `${style.accent("▸")}  ${idx}  ${slot.detail || style.dim("…")}`;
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
  return [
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
    style.dim(formatElapsed(Date.now() - state.startedAt)),
  ].join(" ");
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

/**
 * Live worker panel: one stderr row per concurrency slot + summary line.
 * Hushes info/step/finish spam; warn/error/batch-done still print.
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
  };

  let paintedLineCount = 0;
  let finished = false;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const clear = (): void => {
    if (!opts.enabled || paintedLineCount <= 0) return;
    clearStderrLines(paintedLineCount);
    paintedLineCount = 0;
  };

  const paint = (): void => {
    if (!opts.enabled || finished) return;
    const lines = [
      ...state.slots.map((s) => formatSlotLine(s, state.total)),
      formatSummary(state),
    ];
    if (paintedLineCount > 0) {
      rewindStderrForRedraw(paintedLineCount);
    }
    for (const line of lines) {
      process.stderr.write(`\r\x1b[2K${line}\n`);
    }
    paintedLineCount = lines.length;
  };

  const observe = (event: RunEvent): void => {
    if (event.type !== "run.message") return;

    // Step / opening detail on the matching worker row
    const stepRun = runIndexFromData(event.data ?? undefined);
    if (event.channel === "step" && stepRun != null) {
      const slot = findSlot(state.slots, stepRun) ?? claimSlot(state.slots, stepRun);
      if (slot.status === "active") slot.detail = detailFromStep(event);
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
      case "start": {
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
        }
        break;
      }
      case "skip": {
        state.skip += 1;
        if (runIndex != null) {
          const slot = claimSlot(state.slots, runIndex);
          slot.status = "skip";
          slot.detail = style.warn("skipped");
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
      if (finished) return;
      paint();
    }, HEARTBEAT_MS);
    heartbeat.unref?.();
  };

  const done = (): void => {
    finished = true;
    stopHeartbeat();
    clear();
  };

  const wrap = (next: RunEmitter): RunEmitter => {
    if (!opts.enabled) return next;
    startHeartbeat();
    paint();
    return (event) => {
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
      clear();
      next(event);
      observe(event);
      paint();
    };
  };

  return { wrap, clear, done };
}
