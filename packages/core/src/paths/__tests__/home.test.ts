import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { resolveGformHome } from "../home.js";

const unixHome = "/home/test";
const winHome = "C:\\Users\\test";

describe("resolveGformHome", () => {
  it("prefers GFORM_HOME over XDG and native defaults", () => {
    expect(
      resolveGformHome({
        env: {
          GFORM_HOME: "/custom/gform",
          XDG_DATA_HOME: "/xdg",
          LOCALAPPDATA: "C:\\AppData\\Local",
        },
        userHome: unixHome,
        host: "linux",
      }),
    ).toBe(resolve("/custom/gform"));
  });

  it("uses XDG_DATA_HOME/gform when GFORM_HOME unset", () => {
    expect(
      resolveGformHome({
        env: { XDG_DATA_HOME: "/xdg/data" },
        userHome: unixHome,
        host: "macos",
      }),
    ).toBe(resolve("/xdg/data", "gform"));
  });

  it("linux default is XDG-shaped under user home", () => {
    expect(
      resolveGformHome({
        env: {},
        userHome: unixHome,
        host: "linux",
      }),
    ).toBe(resolve(unixHome, ".local", "share", "gform"));
  });

  it("wsl default stays on Linux home (not Windows profile)", () => {
    expect(
      resolveGformHome({
        env: { USERPROFILE: "C:\\Users\\win", LOCALAPPDATA: "C:\\Users\\win\\AppData\\Local" },
        userHome: "/home/wsluser",
        host: "wsl",
      }),
    ).toBe(resolve("/home/wsluser", ".local", "share", "gform"));
  });

  it("macos default is Application Support", () => {
    expect(
      resolveGformHome({
        env: {},
        userHome: "/Users/ada",
        host: "macos",
      }),
    ).toBe(resolve("/Users/ada", "Library", "Application Support", "gform"));
  });

  it("windows default prefers LOCALAPPDATA", () => {
    expect(
      resolveGformHome({
        env: { LOCALAPPDATA: "C:\\Users\\ada\\AppData\\Local" },
        userHome: winHome,
        host: "windows",
      }),
    ).toBe(resolve("C:\\Users\\ada\\AppData\\Local", "gform"));
  });

  it("windows falls back to AppData/Local under user home", () => {
    expect(
      resolveGformHome({
        env: {},
        userHome: winHome,
        host: "windows",
      }),
    ).toBe(resolve(winHome, "AppData", "Local", "gform"));
  });

  it("trims empty GFORM_HOME and falls through", () => {
    expect(
      resolveGformHome({
        env: { GFORM_HOME: "   ", XDG_DATA_HOME: "/xdg" },
        userHome: unixHome,
        host: "linux",
      }),
    ).toBe(resolve("/xdg", "gform"));
  });
});
