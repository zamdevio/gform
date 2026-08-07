import { describe, it, expect, beforeEach } from "vitest";
import {
  clearDebugContext,
  isDebugEnabled,
  setDebugContext,
  setDebugEnabled,
  logger,
  setHostEmit,
} from "../logger.js";
import type { RunEvent } from "../../types/shared/run/index.js";

describe("logger.debug attribution", () => {
  beforeEach(() => {
    clearDebugContext();
    setDebugEnabled(false);
    setHostEmit(undefined);
  });

  it("prefixes run+step when context is set", () => {
    const seen: RunEvent[] = [];
    setHostEmit((e) => seen.push(e));
    setDebugEnabled(true);
    setDebugContext({
      runIndex: 2,
      runTotal: 5,
      stepIndex: 3,
      stepTotal: 8,
    });
    logger.debug("content · resolve · cache=miss");
    expect(isDebugEnabled()).toBe(true);
    expect(seen).toHaveLength(1);
    const ev = seen[0]!;
    expect(ev.type).toBe("run.message");
    if (ev.type !== "run.message") return;
    expect(ev.message).toBe(
      "[run 2/5] step 3/8 content · resolve · cache=miss",
    );
    expect(ev.data?.runIndex).toBe(2);
    expect(ev.data?.stepIndex).toBe(3);
  });

  it("emits nothing when debug is off", () => {
    const seen: RunEvent[] = [];
    setHostEmit((e) => seen.push(e));
    setDebugEnabled(false);
    logger.debug("nope");
    expect(seen).toHaveLength(0);
  });
});
