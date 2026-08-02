import { describe, it, expect } from "vitest";
import { isPublishedVersionNewer } from "../registry.js";

describe("isPublishedVersionNewer", () => {
  it("compares core semver", () => {
    expect(isPublishedVersionNewer("1.2.0", "1.1.9")).toBe(true);
    expect(isPublishedVersionNewer("1.1.9", "1.2.0")).toBe(false);
    expect(isPublishedVersionNewer("1.0.0", "1.0.0")).toBe(false);
  });
});
