import { describe, it, expect, vi, afterEach } from "vitest";
import type { RunEvent } from "@zamdevio/gform-core";
import {
  createBatchStatusLine,
  isLiveProgressOnlyEvent,
  shouldHushLiveLog,
} from "../line.js";
import { canPrintLiveProgress } from "../policy.js";
import {
  formatRunFinishedBody,
  formatRunSummaryBody,
  formatSubmitParen,
} from "../format.js";
import { stripAnsiVisible } from "../../ansi.js";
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
  noBanner: false,
  top: 10,
  full: false,
};

describe("canPrintLiveProgress", () => {
  it("defaults on when flag not opted out; respects gates", () => {
    expect(canPrintLiveProgress(baseRun, { noLive: true })).toBe(false);
    expect(canPrintLiveProgress({ ...baseRun, json: true })).toBe(false);
    expect(canPrintLiveProgress({ ...baseRun, quiet: true })).toBe(false);
    expect(canPrintLiveProgress({ ...baseRun, silent: true })).toBe(false);
  });
});

describe("formatRunFinishedBody", () => {
  it("styles form + submit paren", () => {
    const body = formatRunFinishedBody({
      runIndex: 2,
      total: 5,
      form: "contact",
      submit: "ok",
    });
    expect(stripAnsiVisible(body)).toBe("2/5  contact  (submit=ok)");
    expect(stripAnsiVisible(formatSubmitParen("failed"))).toBe("(submit=failed)");
  });
});

describe("formatRunSummaryBody", () => {
  it("formats single and multi summaries", () => {
    expect(
      stripAnsiVisible(
        formatRunSummaryBody({
          form: "contact",
          total: 1,
          success: 1,
          failed: 0,
          skipped: 0,
          durationMs: 3200,
        }),
      ),
    ).toBe("contact · ✓1 ✗0 ⊘0 · 3.2s");
    expect(
      stripAnsiVisible(
        formatRunSummaryBody({
          form: "contact",
          total: 5,
          success: 3,
          failed: 1,
          skipped: 1,
          variantMode: "rotate",
          durationMs: 13100,
        }),
      ),
    ).toBe("contact · 5× · ✓3 ✗1 ⊘1 · rotate · 13.1s");
  });
});

describe("shouldHushLiveLog", () => {
  it("hushes info, step, notice, verbose, runFinished, and batchSummary; keeps warn", () => {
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
        level: "notice",
        message: "content · decide",
        data: { softNotice: true },
      }),
    ).toBe(true);
    expect(
      shouldHushLiveLog({
        type: "run.message",
        op: "run",
        at: 1,
        level: "detail",
        channel: "verbose",
        message: "content · resolve",
        data: { runIndex: 1 },
      }),
    ).toBe(true);
    expect(
      shouldHushLiveLog({
        type: "run.message",
        op: "run",
        at: 1,
        level: "notice",
        message: "Finished",
        data: { runFinished: true, form: "c", submit: "ok" },
      }),
    ).toBe(true);
    expect(
      shouldHushLiveLog({
        type: "run.message",
        op: "run",
        at: 1,
        level: "notice",
        message: "Done",
        data: { batchSummary: true, success: 1, failed: 0, skipped: 0, total: 1 },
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
  });
});

describe("createBatchStatusLine", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("paints worker rows and hushes start/ok/finish", () => {
    const writes: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation(((chunk: string) => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stderr.write);
    Object.defineProperty(process.stderr, "isTTY", { value: true, configurable: true });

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

    emit({
      type: "run.message",
      op: "run",
      at: 1,
      level: "info",
      message: "[run 1/2] start",
      data: { batch: true, runIndex: 1, total: 2, phase: "start" },
    });
    emit({
      type: "run.message",
      op: "run",
      at: 2,
      level: "info",
      channel: "step",
      message: '[run 1/2] text "Name"',
      data: { index: 1, total: 6, runIndex: 1 },
    });
    emit({
      type: "run.message",
      op: "run",
      at: 3,
      level: "detail",
      channel: "verbose",
      message: "[run 1/2] ok",
      data: { batch: true, runIndex: 1, total: 2, phase: "ok" },
    });
    expect(isLiveProgressOnlyEvent({
      type: "run.message",
      op: "run",
      at: 3,
      level: "detail",
      channel: "verbose",
      message: "ok",
      data: { batch: true, runIndex: 1, total: 2, phase: "ok" },
    })).toBe(true);

    const warn: RunEvent = {
      type: "run.message",
      op: "run",
      at: 4,
      level: "warn",
      message: "pool warn",
    };
    emit(warn);
    expect(seen).toEqual([warn]);

    const flat = writes.map(stripAnsiVisible).join("");
    expect(flat).toContain("contact");
    expect(flat).toContain("1/2");
    live.done();
  });

  it("respects -T listing cap for worker rows", () => {
    const writes: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation(((chunk: string) => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stderr.write);
    Object.defineProperty(process.stderr, "isTTY", { value: true, configurable: true });

    const live = createBatchStatusLine({
      form: "contact",
      total: 5,
      concurrency: 5,
      enabled: true,
      top: 2,
    });
    live.wrap(() => {});
    const flat = writes.map(stripAnsiVisible).join("");
    expect(flat).toContain("…and 3 more");
    expect(flat).toContain("showing 2 of 5");
    live.done();
    const after = writes.map(stripAnsiVisible).join("");
    // done() reclaim should not leave the more-line as the only lasting content expectation —
    // just ensure teardown does not throw.
    expect(after.length).toBeGreaterThan(0);
  });

  it("nests a └── debug line under the worker when -d breadcrumbs arrive", () => {
    const writes: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation(((chunk: string) => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stderr.write);
    Object.defineProperty(process.stderr, "isTTY", { value: true, configurable: true });

    const live = createBatchStatusLine({
      form: "contact",
      total: 2,
      concurrency: 1,
      enabled: true,
    });
    const emit = live.wrap(() => {});
    emit({
      type: "run.message",
      op: "run",
      at: 1,
      level: "info",
      message: "[run 1/2] start",
      data: { batch: true, runIndex: 1, total: 2, phase: "start" },
    });
    emit({
      type: "run.message",
      op: "run",
      at: 2,
      level: "info",
      channel: "step",
      message: '[run 1/2] text "Name"',
      data: { index: 1, total: 6, runIndex: 1 },
    });
    emit({
      type: "run.message",
      op: "run",
      at: 3,
      level: "detail",
      channel: "verbose",
      message: "[run 1/2] step 1/6 content · resolve · cache=miss",
      data: { runIndex: 1, stepIndex: 1 },
    });
    const flat = writes.map(stripAnsiVisible).join("\n");
    expect(flat).toContain("text \"Name\"");
    expect(flat).toMatch(/└──\s+content · resolve · cache=miss/);
    live.done();
  });

  it("paints delay phase with frozen summary timer", () => {
    const writes: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation(((chunk: string) => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stderr.write);
    Object.defineProperty(process.stderr, "isTTY", { value: true, configurable: true });

    const live = createBatchStatusLine({
      form: "contact",
      total: 2,
      concurrency: 1,
      enabled: true,
    });
    const emit = live.wrap(() => {});
    emit({
      type: "run.message",
      op: "run",
      at: 1,
      level: "info",
      message: "[run 2/2] delaying 2s (-D)",
      data: { batch: true, runIndex: 2, total: 2, phase: "delay", delayMs: 2000 },
    });
    const flat = writes.map(stripAnsiVisible).join("");
    expect(flat).toContain("delaying");
    expect(flat).toMatch(/2\/2/);
    live.done();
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
