import type { RunEmitter, RunEvent } from "@zamdevio/gform-core";
import { style } from "../style.js";
import type { BatchProgressPhase, BatchStatusLineOptions } from "../../types/progress/index.js";

const CLEAR = "\r\x1b[2K";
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

/** Live mode hushes scrolling info/step spam (status bar tracks those). */
export function shouldHushLiveLog(event: RunEvent): boolean {
  if (event.type !== "run.message") return false;
  if (isLiveProgressOnlyEvent(event)) return true;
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

function formatLine(state: State): string {
  const done = completedCount(state);
  const workers =
    state.concurrency > 1
      ? `${state.concurrency} workers`
      : "1 worker";
  const bits = [
    style.dim("gform run"),
    style.bold(state.form),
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
  ];
  if (state.active > 0 && state.concurrency > 1) {
    bits.push(style.dim("·"), style.accent(`${state.active} active`));
  }
  return bits.join(" ");
}

/**
 * Single stderr status line for `--live` batch runs.
 * Hushes info/step spam; clears before printable logs, then redraws.
 */
export function createBatchStatusLine(opts: BatchStatusLineOptions): {
  wrap: (next: RunEmitter) => RunEmitter;
  clear: () => void;
  done: () => void;
} {
  const state: State = {
    form: opts.form,
    total: Math.max(1, opts.total),
    concurrency: Math.max(1, opts.concurrency),
    ok: 0,
    fail: 0,
    skip: 0,
    abort: 0,
    active: 0,
    startedAt: Date.now(),
  };

  let painted = false;
  let finished = false;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const clear = (): void => {
    if (!opts.enabled || !painted) return;
    process.stderr.write(CLEAR);
    painted = false;
  };

  const paint = (): void => {
    if (!opts.enabled || finished) return;
    process.stderr.write(`${CLEAR}${formatLine(state)}`);
    painted = true;
  };

  const observe = (event: RunEvent): void => {
    if (!isBatchEvent(event)) return;
    const phase = String(event.data.phase) as BatchProgressPhase;
    if (typeof event.data.total === "number" && event.data.total > 0) {
      state.total = event.data.total;
    }
    switch (phase) {
      case "start":
        state.active += 1;
        break;
      case "ok":
        state.active = Math.max(0, state.active - 1);
        state.ok += 1;
        break;
      case "fail":
        state.active = Math.max(0, state.active - 1);
        state.fail += 1;
        break;
      case "skip":
        state.skip += 1;
        break;
      case "abort":
        state.active = Math.max(0, state.active - 1);
        state.abort += 1;
        break;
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
      if (painted || state.active > 0 || completedCount(state) > 0) {
        paint();
      }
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
      clear();
      const hush = shouldHushLiveLog(event);
      if (!hush) next(event);
      observe(event);
      paint();
    };
  };

  return { wrap, clear, done };
}
