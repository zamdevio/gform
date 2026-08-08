import { afterEach, describe, expect, it } from "vitest";
import {
  beginKeepOpenPhase,
  endKeepOpenPhase,
  formatAbortDetail,
  isBrowserClosedError,
  isKeepOpenPhase,
  isRunAborted,
  markRunAborted,
  resetRunAbort,
} from "../abort.js";

afterEach(() => {
  resetRunAbort();
});

describe("run abort helpers", () => {
  it("marks abort once", () => {
    expect(isRunAborted()).toBe(false);
    markRunAborted("signal");
    markRunAborted("browser-closed");
    expect(isRunAborted()).toBe(true);
  });

  it("tracks keep-open phase", () => {
    expect(isKeepOpenPhase()).toBe(false);
    beginKeepOpenPhase();
    expect(isKeepOpenPhase()).toBe(true);
    endKeepOpenPhase();
    expect(isKeepOpenPhase()).toBe(false);
  });

  it("detects closed browser errors", () => {
    expect(
      isBrowserClosedError(new Error("Target page, context or browser has been closed")),
    ).toBe(true);
    expect(isBrowserClosedError(new Error("timeout waiting for selector"))).toBe(false);
  });

  it("strips Playwright Call log unless debug", () => {
    const raw = [
      "locator.click: Target page, context or browser has been closed",
      "Call log:",
      "  - waiting for locator('…')",
    ].join("\n");
    expect(formatAbortDetail(new Error(raw), false)).toBe(
      "locator.click: Target page, context or browser has been closed",
    );
    expect(formatAbortDetail(new Error(raw), true)).toContain("Call log:");
  });

  it("does not duplicate cause when already embedded in message", () => {
    const cause = new Error('Checkbox "X" not found');
    const wrapped = new Error(
      `${cause.message}\n  Tip: Assist optional — re-run with --headed`,
      { cause },
    );
    const detail = formatAbortDetail(wrapped, false);
    expect(detail).toContain("Checkbox");
    expect(detail).toContain("Tip:");
    expect(detail.match(/Checkbox/g)?.length).toBe(1);
  });
});
