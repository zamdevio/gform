import { describe, expect, it } from "vitest";
import { looksLikeDisplayFailure } from "../launch.js";

describe("looksLikeDisplayFailure", () => {
  it("matches common missing-display errors", () => {
    expect(looksLikeDisplayFailure("Missing X server or $DISPLAY")).toBe(true);
    expect(looksLikeDisplayFailure("cannot open display :0")).toBe(true);
    expect(looksLikeDisplayFailure("Failed to connect to the Wayland display")).toBe(
      true,
    );
  });

  it("ignores unrelated launch noise", () => {
    expect(looksLikeDisplayFailure("Executable doesn't exist")).toBe(false);
    expect(looksLikeDisplayFailure("Target closed")).toBe(false);
  });
});
