import { describe, it, expect } from "vitest";
import { stripAnsiVisible } from "../../ansi.js";
import { styleDebugAttribution } from "../format.js";

describe("styleDebugAttribution", () => {
  it("styles run + step prefixes", () => {
    const styled = styleDebugAttribution(
      "[run 2/5] step 3/8 content · resolve · cache=miss",
    );
    expect(stripAnsiVisible(styled)).toBe(
      "[run 2/5] [step 3/8] content · resolve · cache=miss",
    );
  });

  it("styles step-only prefix", () => {
    expect(stripAnsiVisible(styleDebugAttribution("step 1/4 fill · file"))).toBe(
      "[step 1/4] fill · file",
    );
  });
});
