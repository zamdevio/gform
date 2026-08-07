import { describe, it, expect, beforeEach } from "vitest";
import {
  commandBannerWasPrinted,
  resetCommandBannerState,
} from "../banner.js";

describe("command banner state", () => {
  beforeEach(() => {
    resetCommandBannerState();
  });

  it("starts unset", () => {
    expect(commandBannerWasPrinted()).toBe(false);
  });

  it("reset clears the flag", () => {
    resetCommandBannerState();
    expect(commandBannerWasPrinted()).toBe(false);
  });
});
