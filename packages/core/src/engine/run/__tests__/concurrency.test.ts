import { describe, expect, it } from "vitest";
import { resolveRunConcurrency } from "../concurrency.js";

describe("resolveRunConcurrency", () => {
  it("warns when request exceeds hard max (even if max == repeat)", () => {
    const r = resolveRunConcurrency({ requested: 10, repeat: 5 });
    expect(r.concurrency).toBe(5);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/capped to 5/);
    expect(r.warnings[0]).toMatch(/worker max is 5/);
    expect(r.warnings[0]).not.toMatch(/--repeat/);
  });

  it("warns when request exceeds repeat only", () => {
    const r = resolveRunConcurrency({ requested: 4, repeat: 2 });
    expect(r.concurrency).toBe(2);
    expect(r.warnings[0]).toMatch(/cannot exceed --repeat 2/);
    expect(r.warnings[0]).not.toMatch(/worker max/);
  });

  it("mentions both reasons when max and repeat both bind", () => {
    const r = resolveRunConcurrency({ requested: 10, repeat: 3 });
    expect(r.concurrency).toBe(3);
    expect(r.warnings[0]).toMatch(/worker max is 5/);
    expect(r.warnings[0]).toMatch(/cannot exceed --repeat 3/);
  });

  it("is silent when request already fits", () => {
    const r = resolveRunConcurrency({ requested: 3, repeat: 5 });
    expect(r).toEqual({ concurrency: 3, warnings: [] });
  });
});
