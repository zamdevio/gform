import { describe, expect, it } from "vitest";
import type { FormConfig } from "@zamdevio/gform-core";
import { listPoolRows, poolsHaveUnequalLengths } from "../pools.js";

const base = {
  name: "demo",
  url: "https://example.com",
  options: {
    headed: false,
    timeoutMs: 1,
    locale: "en",
    variantMode: "rotate" as const,
  },
};

describe("listPoolRows", () => {
  it("collects pool lengths from answerable steps", () => {
    const config = {
      ...base,
      steps: [
        { action: "text", question: "Name", value: "a", pool: ["a", "b", "c"] },
        { action: "next" },
        {
          action: "checkbox",
          question: "Pick",
          values: ["x"],
          pools: [["x"], ["y"]],
        },
      ],
    } as FormConfig;
    expect(listPoolRows(config)).toEqual([
      { label: "Name", length: 3 },
      { label: "Pick", length: 2 },
    ]);
    expect(poolsHaveUnequalLengths(listPoolRows(config))).toBe(true);
  });

  it("reports equal lengths", () => {
    const rows = [
      { label: "a", length: 3 },
      { label: "b", length: 3 },
    ];
    expect(poolsHaveUnequalLengths(rows)).toBe(false);
  });
});
