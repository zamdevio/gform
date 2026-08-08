import { describe, expect, it } from "vitest";
import { formPageCount, pageNumberByItem } from "../index.js";
import type { InspectQuestion } from "../../../../types/inspect/index.js";

function q(
  type: string,
  title = type,
): InspectQuestion {
  return {
    id: 1,
    title,
    type,
    typeCode: 0,
    entryId: null,
    required: false,
    options: [],
    answerable: type !== "section" && type !== "title",
    rows: [],
    branches: {},
    subtype: null,
    accept: [],
    maxFiles: null,
    maxBytes: null,
    fileHint: null,
  };
}

describe("form pages", () => {
  it("counts one page when there are no section breaks", () => {
    const items = [q("short_text"), q("title", "H")];
    expect(formPageCount(items)).toBe(1);
    expect(pageNumberByItem(items)).toEqual([1, 1]);
  });

  it("starts pages at each section when the form opens with a section", () => {
    const items = [
      q("section", "A"),
      q("short_text"),
      q("section", "B"),
      q("rating"),
    ];
    expect(formPageCount(items)).toBe(2);
    expect(pageNumberByItem(items)).toEqual([1, 1, 2, 2]);
  });

  it("keeps preamble questions on page 1 before the first section", () => {
    const items = [
      q("short_text"),
      q("section", "Later"),
      q("paragraph"),
    ];
    expect(formPageCount(items)).toBe(2);
    expect(pageNumberByItem(items)).toEqual([1, 2, 2]);
  });

  it("returns 0 for an empty form", () => {
    expect(formPageCount([])).toBe(0);
    expect(pageNumberByItem([])).toEqual([]);
  });
});
