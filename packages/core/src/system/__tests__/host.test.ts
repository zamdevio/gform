import { describe, expect, it } from "vitest";
import { detectHost, winPathToWsl } from "../host.js";
import { listBrowserCandidates } from "../browsers/index.js";

describe("host detection", () => {
  it("detectHost returns a known kind", () => {
    expect(["windows", "macos", "linux", "wsl"]).toContain(detectHost());
  });

  it("winPathToWsl maps drive paths", () => {
    expect(winPathToWsl("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe")).toBe(
      "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe",
    );
  });

  it("listBrowserCandidates returns an array for current host", () => {
    const list = listBrowserCandidates();
    expect(Array.isArray(list)).toBe(true);
  });
});
