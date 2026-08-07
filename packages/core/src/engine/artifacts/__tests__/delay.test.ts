import { describe, it, expect } from "vitest";
import { parseDelayMs } from "../history.js";

describe("parseDelayMs", () => {
  it("treats bare numbers as seconds", () => {
    expect(parseDelayMs("2")).toBe(2000);
    expect(parseDelayMs("0.5")).toBe(500);
  });

  it("parses ms, s, and m", () => {
    expect(parseDelayMs("500ms")).toBe(500);
    expect(parseDelayMs("2s")).toBe(2000);
    expect(parseDelayMs("1m")).toBe(60_000);
  });

  it("returns 0 when unset", () => {
    expect(parseDelayMs(undefined)).toBe(0);
    expect(parseDelayMs("")).toBe(0);
  });

  it("guides on unsupported units", () => {
    expect(() => parseDelayMs("2min")).toThrow(/500ms, 2s, or 1m/);
    expect(() => parseDelayMs("2h")).toThrow(/bare number = seconds/);
    expect(() => parseDelayMs("fast")).toThrow(/Invalid --delay/);
  });
});
