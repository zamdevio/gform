import { describe, it, expect, vi, afterEach } from "vitest";
import type { RunEvent } from "@zamdevio/gform-core";
import {
  createBatchStatusLine,
  isLiveProgressOnlyEvent,
  shouldHushLiveLog,
} from "../status-line.js";
import { canPrintLiveProgress } from "../policy.js";
import type { CliRunOptions } from "../../../types/run/index.js";

const baseRun: CliRunOptions = {
  debug: false,
  quiet: false,
  silent: false,
  json: false,
  jsonPretty: true,
  noColor: false,
  noLogChannel: false,
  noLogPrefix: false,
  top: 10,
  full: false,
};

describe("canPrintLiveProgress", () => {
  it("requires flag + stderr TTY + human gates", () => {
    expect(canPrintLiveProgress(baseRun, false)).toBe(false);
    expect(canPrintLiveProgress({ ...baseRun, json: true }, true)).toBe(false);
    expect(canPrintLiveProgress({ ...baseRun, quiet: true }, true)).toBe(false);
    expect(canPrintLiveProgress({ ...baseRun, silent: true }, true)).toBe(false);
  });
});

describe("shouldHushLiveLog", () => {
  it("hushes info and step; keeps warn/notice", () => {
    expect(
      shouldHushLiveLog({
        type: "run.message",
        op: "run",
        at: 1,
        level: "info",
        message: "x",
      }),
    ).toBe(true);
    expect(
      shouldHushLiveLog({
        type: "run.message",
        op: "run",
        at: 1,
        level: "info",
        channel: "step",
        message: "step",
      }),
    ).toBe(true);
    expect(
      shouldHushLiveLog({
        type: "run.message",
        op: "run",
        at: 1,
        level: "warn",
        message: "w",
      }),
    ).toBe(false);
    expect(
      shouldHushLiveLog({
        type: "run.message",
        op: "run",
        at: 1,
        level: "notice",
        message: "ok",
      }),
    ).toBe(false);
  });
});

describe("createBatchStatusLine", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hushes info start but still observes counters; swallows progress-only ok", () => {
    const writes: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation(((chunk: string) => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stderr.write);

    const seen: RunEvent[] = [];
    const live = createBatchStatusLine({
      form: "contact",
      total: 2,
      concurrency: 2,
      enabled: true,
    });
    const emit = live.wrap((e) => {
      seen.push(e);
    });

    const start: RunEvent = {
      type: "run.message",
      op: "run",
      at: 1,
      level: "info",
      message: "[run 1/2] start",
      data: { batch: true, runIndex: 1, total: 2, phase: "start" },
    };
    const ok: RunEvent = {
      type: "run.message",
      op: "run",
      at: 2,
      level: "detail",
      channel: "verbose",
      message: "[run 1/2] ok",
      data: { batch: true, runIndex: 1, total: 2, phase: "ok" },
    };
    const notice: RunEvent = {
      type: "run.message",
      op: "run",
      at: 3,
      level: "notice",
      message: "Finished",
    };

    expect(isLiveProgressOnlyEvent(ok)).toBe(true);
    emit(start);
    emit(ok);
    emit(notice);
    // info start + progress ok hush; notice forwards
    expect(seen).toEqual([notice]);
    // fraction uses completed/total → 1/2 after ok
    expect(writes.some((w) => w.includes("1/2"))).toBe(true);
    expect(writes.some((w) => w.includes("contact"))).toBe(true);
    live.done();
    const afterDone = writes.length;
    emit(start);
    // done() stops further paints
    expect(writes.length).toBe(afterDone);
  });

  it("is a no-op wrap when disabled", () => {
    const seen: RunEvent[] = [];
    const live = createBatchStatusLine({
      form: "x",
      total: 1,
      concurrency: 1,
      enabled: false,
    });
    const emit = live.wrap((e) => {
      seen.push(e);
    });
    const ev: RunEvent = {
      type: "run.message",
      op: "run",
      at: 1,
      level: "info",
      message: "hi",
    };
    emit(ev);
    expect(seen).toEqual([ev]);
  });
});
