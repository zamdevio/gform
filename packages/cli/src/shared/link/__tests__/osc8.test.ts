import { describe, it, expect, afterEach } from "vitest";
import { hyperlink, supportsOsc8 } from "../osc8.js";
import { linkPath, linkUrl, linkifyHttpUrls, toFileUrl } from "../file.js";
import { stripAnsiVisible } from "../../ansi.js";

function clearHyperlinkEnv(): void {
  delete process.env.FORCE_HYPERLINK;
  delete process.env.NO_COLOR;
  delete process.env.FORCE_COLOR;
  delete process.env.CI;
  delete process.env.GITHUB_ACTIONS;
  delete process.env.WT_SESSION;
  delete process.env.TERM_PROGRAM;
  delete process.env.VTE_VERSION;
  delete process.env.KITTY_WINDOW_ID;
  delete process.env.TERM;
  delete process.env.TERMINAL_EMULATOR;
}

describe("supportsOsc8", () => {
  const saved = { ...process.env };

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in saved)) delete process.env[key];
    }
    for (const key of Object.keys(saved)) {
      const v = saved[key];
      if (v === undefined) delete process.env[key];
      else process.env[key] = v;
    }
  });

  it("respects FORCE_HYPERLINK", () => {
    clearHyperlinkEnv();
    process.env.FORCE_HYPERLINK = "1";
    expect(supportsOsc8({ isTTY: false } as NodeJS.WriteStream)).toBe(true);
    process.env.FORCE_HYPERLINK = "0";
    expect(supportsOsc8({ isTTY: true } as NodeJS.WriteStream)).toBe(false);
  });

  it("is off under NO_COLOR even on TTY", () => {
    clearHyperlinkEnv();
    process.env.NO_COLOR = "1";
    process.env.WT_SESSION = "1";
    expect(supportsOsc8({ isTTY: true } as NodeJS.WriteStream)).toBe(false);
  });

  it("is off in CI", () => {
    clearHyperlinkEnv();
    process.env.CI = "1";
    process.env.WT_SESSION = "1";
    expect(supportsOsc8({ isTTY: true } as NodeJS.WriteStream)).toBe(false);
  });

  it("is on for WT_SESSION on TTY", () => {
    clearHyperlinkEnv();
    process.env.WT_SESSION = "abc";
    expect(supportsOsc8({ isTTY: true } as NodeJS.WriteStream)).toBe(true);
    expect(supportsOsc8({ isTTY: false } as NodeJS.WriteStream)).toBe(false);
  });
});

describe("hyperlink", () => {
  it("wraps when enabled", () => {
    const out = hyperlink("docs", "https://example.com", { enabled: true });
    expect(out).toBe("\u001b]8;;https://example.com\u0007docs\u001b]8;;\u0007");
  });

  it("returns plain text when disabled", () => {
    expect(hyperlink("docs", "https://example.com", { enabled: false })).toBe("docs");
  });
});

describe("linkPath / linkUrl", () => {
  const saved = { ...process.env };

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in saved)) delete process.env[key];
    }
    for (const key of Object.keys(saved)) {
      const v = saved[key];
      if (v === undefined) delete process.env[key];
      else process.env[key] = v;
    }
  });

  it("builds file:// targets", () => {
    const href = toFileUrl("/tmp/foo bar.yaml");
    expect(href.startsWith("file://")).toBe(true);
    expect(href).toContain("foo%20bar.yaml");
  });

  it("degrades to plain text when FORCE_HYPERLINK=0", () => {
    clearHyperlinkEnv();
    process.env.FORCE_HYPERLINK = "0";
    expect(linkUrl("https://forms.google.com/x")).toBe("https://forms.google.com/x");
    expect(linkPath("/tmp/a.yaml")).toBe("/tmp/a.yaml");
  });

  it("stripAnsiVisible removes OSC-8 for width", () => {
    const linked = hyperlink("/tmp/a", "file:///tmp/a", { enabled: true });
    expect(stripAnsiVisible(linked)).toBe("/tmp/a");
  });

  it("linkifyHttpUrls wraps bare https URLs", () => {
    process.env.FORCE_HYPERLINK = "1";
    const out = linkifyHttpUrls("Open manually: https://accounts.google.com/x");
    expect(out).toContain("\u001b]8;;https://accounts.google.com/x\u0007");
    expect(stripAnsiVisible(out)).toBe("Open manually: https://accounts.google.com/x");
  });
});
