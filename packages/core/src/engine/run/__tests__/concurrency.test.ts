import { describe, expect, it } from "vitest";
import { MAX_RUN_CONCURRENCY } from "../../../shared/constants/index.js";
import { resolveRunConcurrency } from "../concurrency.js";

describe("resolveRunConcurrency", () => {
  it("warns when request exceeds hard max", () => {
    const r = resolveRunConcurrency({
      requested: MAX_RUN_CONCURRENCY + 4,
      repeat: MAX_RUN_CONCURRENCY + 10,
    });
    expect(r.concurrency).toBe(MAX_RUN_CONCURRENCY);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(new RegExp(`capped to ${MAX_RUN_CONCURRENCY}`));
    expect(r.warnings[0]).toMatch(new RegExp(`worker max is ${MAX_RUN_CONCURRENCY}`));
    expect(r.warnings[0]).not.toMatch(/--repeat/);
  });

  it("warns when request exceeds repeat only", () => {
    const r = resolveRunConcurrency({ requested: 4, repeat: 2 });
    expect(r.concurrency).toBe(2);
    expect(r.warnings[0]).toMatch(/cannot exceed --repeat 2/);
    expect(r.warnings[0]).not.toMatch(/worker max/);
  });

  it("mentions both reasons when max and repeat both bind", () => {
    const r = resolveRunConcurrency({
      requested: MAX_RUN_CONCURRENCY + 4,
      repeat: 3,
    });
    expect(r.concurrency).toBe(3);
    expect(r.warnings[0]).toMatch(new RegExp(`worker max is ${MAX_RUN_CONCURRENCY}`));
    expect(r.warnings[0]).toMatch(/cannot exceed --repeat 3/);
  });

  it("is silent when request already fits", () => {
    const r = resolveRunConcurrency({ requested: 3, repeat: 5 });
    expect(r).toEqual({ concurrency: 3, warnings: [] });
  });
});
