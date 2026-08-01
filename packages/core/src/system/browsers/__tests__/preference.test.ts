import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearDefaultBrowserId,
  getDefaultBrowserId,
  parseBrowserOpenId,
  setDefaultBrowserId,
} from "../preference.js";

describe("browser preference", () => {
  let home: string;
  const prev = process.env.GFORM_HOME;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "gform-browsers-"));
    process.env.GFORM_HOME = home;
  });

  afterEach(() => {
    if (prev === undefined) delete process.env.GFORM_HOME;
    else process.env.GFORM_HOME = prev;
    rmSync(home, { recursive: true, force: true });
  });

  it("parseBrowserOpenId accepts known ids", () => {
    expect(parseBrowserOpenId("Chrome")).toBe("chrome");
    expect(parseBrowserOpenId("playwright")).toBe("playwright");
  });

  it("parseBrowserOpenId rejects unknown", () => {
    expect(() => parseBrowserOpenId("netscape")).toThrow(/Unknown browser/);
  });

  it("set/get/clear default", () => {
    expect(getDefaultBrowserId()).toBeNull();
    setDefaultBrowserId("chrome");
    expect(getDefaultBrowserId()).toBe("chrome");
    expect(clearDefaultBrowserId()).toBe(true);
    expect(getDefaultBrowserId()).toBeNull();
  });
});
