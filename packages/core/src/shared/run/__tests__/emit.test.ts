import { describe, expect, it } from "vitest";
import { emitRunEvent, emitRunMessage, noopRunEmitter } from "../index.js";
import type { RunEvent } from "../../../types/shared/run/index.js";

describe("shared/run emit", () => {
  it("noopRunEmitter ignores events", () => {
    expect(() =>
      noopRunEmitter({
        type: "run.message",
        op: "run",
        at: 0,
        level: "info",
        message: "x",
      }),
    ).not.toThrow();
  });

  it("emitRunEvent swallows subscriber errors", () => {
    const bad: typeof noopRunEmitter = () => {
      throw new Error("host boom");
    };
    expect(() =>
      emitRunEvent(bad, {
        type: "run.message",
        op: "run",
        at: 0,
        level: "info",
        message: "x",
      }),
    ).not.toThrow();
  });

  it("emitRunMessage builds run.message events", () => {
    const seen: RunEvent[] = [];
    emitRunMessage((e) => seen.push(e), {
      op: "verify",
      level: "warn",
      message: "hello",
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      type: "run.message",
      op: "verify",
      level: "warn",
      message: "hello",
    });
  });
});
