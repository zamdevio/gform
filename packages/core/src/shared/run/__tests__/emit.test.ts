import { describe, expect, it } from "vitest";
import { emitRunEvent, noopRunEmitter } from "../index.js";

describe("shared/run stubs", () => {
  it("noopRunEmitter ignores events", () => {
    expect(() => noopRunEmitter({ type: "run.message" })).not.toThrow();
  });

  it("emitRunEvent swallows subscriber errors", () => {
    const bad: typeof noopRunEmitter = () => {
      throw new Error("host boom");
    };
    expect(() => emitRunEvent(bad, { type: "run.message" })).not.toThrow();
  });
});
