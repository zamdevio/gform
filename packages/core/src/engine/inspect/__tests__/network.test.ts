import { describe, it, expect } from "vitest";
import { networkErrorMessage } from "../inspect.js";

describe("networkErrorMessage", () => {
  it("maps EAI_AGAIN / fetch failed to a clear DNS tip", () => {
    const cause = Object.assign(new Error("getaddrinfo EAI_AGAIN docs.google.com"), {
      code: "EAI_AGAIN",
      hostname: "docs.google.com",
    });
    const err = Object.assign(new TypeError("fetch failed"), { cause });
    expect(networkErrorMessage(err)).toMatch(/Network error.*docs\.google\.com.*EAI_AGAIN/i);
    expect(networkErrorMessage(err)).toMatch(/DNS\/VPN/i);
  });

  it("falls back to message for unknown errors", () => {
    expect(networkErrorMessage(new Error("boom"))).toBe("boom");
  });
});
