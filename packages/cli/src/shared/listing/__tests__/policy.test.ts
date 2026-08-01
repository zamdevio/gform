import { describe, expect, it } from "vitest";
import { DEFAULT_LIST_TOP } from "../../constants/index.js";
import { applyListPolicy, resolveListLimit } from "../policy.js";

describe("listing policy", () => {
  it("defaults to DEFAULT_LIST_TOP", () => {
    expect(resolveListLimit({})).toBe(DEFAULT_LIST_TOP);
  });

  it("full wins over top", () => {
    expect(resolveListLimit({ top: 2, full: true })).toBe(Number.POSITIVE_INFINITY);
  });

  it("slices and reports hidden", () => {
    const items = Array.from({ length: 15 }, (_, i) => i);
    const slice = applyListPolicy(items, { top: 5 });
    expect(slice.shown).toEqual([0, 1, 2, 3, 4]);
    expect(slice.hidden).toBe(10);
    expect(slice.truncated).toBe(true);
    expect(slice.total).toBe(15);
  });

  it("no truncate when under limit", () => {
    const slice = applyListPolicy([1, 2, 3], { top: 10 });
    expect(slice.truncated).toBe(false);
    expect(slice.hidden).toBe(0);
  });
});
