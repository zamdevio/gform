import { describe, expect, it } from "vitest";
import { canEmit, canPrintInfo, canPrintWarn } from "../policy.js";
import type { CliRunOptions } from "../../../types/run/index.js";

const base: CliRunOptions = {
  debug: false,
  quiet: false,
  silent: false,
  json: false,
  jsonPretty: true,
  noColor: false,
  noLogChannel: false,
  noLogPrefix: false,
  noBanner: false,
  top: 10,
  full: false,
};

describe("logger policy", () => {
  it("info off under quiet / silent / json", () => {
    expect(canPrintInfo(base)).toBe(true);
    expect(canPrintInfo({ ...base, quiet: true })).toBe(false);
    expect(canPrintInfo({ ...base, silent: true })).toBe(false);
    expect(canPrintInfo({ ...base, json: true })).toBe(false);
  });

  it("warn on under quiet; off under silent / json", () => {
    expect(canPrintWarn({ ...base, quiet: true })).toBe(true);
    expect(canPrintWarn({ ...base, silent: true })).toBe(false);
    expect(canPrintWarn({ ...base, json: true })).toBe(false);
  });

  it("debug only when debug flag and not silent/json", () => {
    expect(canEmit({ ...base, debug: true }, "debug")).toBe(true);
    expect(canEmit(base, "debug")).toBe(false);
    expect(canEmit({ ...base, debug: true, silent: true }, "debug")).toBe(false);
  });
});
