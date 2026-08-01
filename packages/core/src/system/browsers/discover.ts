/**
 * Resolve Chrome / Brave / Edge / Chromium executables per host kind.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { BrowserCandidate, HostKind } from "../../types/system/index.js";
import { detectHost, hostHome, wslWindowsUserHome } from "../host.js";

function firstExisting(paths: string[]): string | undefined {
  for (const p of paths) {
    if (p && existsSync(p)) return p;
  }
  return undefined;
}

function windowsCandidates(home: string): BrowserCandidate[] {
  const pf = process.env["ProgramFiles"] ?? "C:\\Program Files";
  const pf86 = process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";
  const local = process.env.LOCALAPPDATA ?? join(home, "AppData", "Local");

  return [
    {
      id: "chrome",
      channel: "chrome",
      label: "Google Chrome",
      executablePath: firstExisting([
        join(pf, "Google", "Chrome", "Application", "chrome.exe"),
        join(pf86, "Google", "Chrome", "Application", "chrome.exe"),
        join(local, "Google", "Chrome", "Application", "chrome.exe"),
      ]),
    },
    {
      id: "brave",
      label: "Brave",
      executablePath: firstExisting([
        join(pf, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
        join(pf86, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
        join(local, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
      ]),
    },
    {
      id: "msedge",
      channel: "msedge",
      label: "Microsoft Edge",
      executablePath: firstExisting([
        join(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
        join(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
      ]),
    },
    {
      id: "chromium",
      label: "Chromium",
      executablePath: firstExisting([
        join(local, "Chromium", "Application", "chrome.exe"),
      ]),
    },
  ];
}

function wslCandidates(): BrowserCandidate[] {
  const winHome = wslWindowsUserHome();
  const local = winHome ? join(winHome, "AppData", "Local") : null;

  // Linux paths FIRST — Playwright can CDP-control these; /mnt/c .exe usually cannot.
  return [
    {
      id: "chrome",
      channel: "chrome",
      label: "Google Chrome (Linux in WSL)",
      executablePath: firstExisting([
        "/usr/bin/google-chrome-stable",
        "/usr/bin/google-chrome",
      ]),
    },
    {
      id: "brave",
      label: "Brave (Linux in WSL)",
      executablePath: firstExisting([
        "/usr/bin/brave-browser",
        "/usr/bin/brave",
        "/opt/brave.com/brave/brave-browser",
      ]),
    },
    {
      id: "msedge",
      channel: "msedge",
      label: "Microsoft Edge (Linux in WSL)",
      executablePath: firstExisting([
        "/usr/bin/microsoft-edge",
        "/usr/bin/microsoft-edge-stable",
      ]),
    },
    {
      id: "chromium",
      label: "Chromium (Linux in WSL)",
      executablePath: firstExisting(["/usr/bin/chromium-browser", "/usr/bin/chromium"]),
    },
    {
      id: "chrome",
      label: "Google Chrome (Windows via WSL)",
      executablePath: firstExisting([
        "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe",
        "/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe",
        local
          ? join(local, "Google", "Chrome", "Application", "chrome.exe")
          : "",
      ].filter(Boolean)),
    },
    {
      id: "brave",
      label: "Brave (Windows via WSL)",
      executablePath: firstExisting([
        "/mnt/c/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
        "/mnt/c/Program Files (x86)/BraveSoftware/Brave-Browser/Application/brave.exe",
        local
          ? join(local, "BraveSoftware", "Brave-Browser", "Application", "brave.exe")
          : "",
      ].filter(Boolean)),
    },
    {
      id: "msedge",
      label: "Microsoft Edge (Windows via WSL)",
      executablePath: firstExisting([
        "/mnt/c/Program Files/Microsoft/Edge/Application/msedge.exe",
        "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      ]),
    },
  ];
}

function linuxCandidates(): BrowserCandidate[] {
  return [
    {
      id: "chrome",
      channel: "chrome",
      label: "Google Chrome",
      executablePath: firstExisting([
        "/usr/bin/google-chrome-stable",
        "/usr/bin/google-chrome",
      ]),
    },
    {
      id: "brave",
      label: "Brave",
      executablePath: firstExisting([
        "/usr/bin/brave-browser",
        "/usr/bin/brave",
        "/opt/brave.com/brave/brave-browser",
      ]),
    },
    {
      id: "msedge",
      channel: "msedge",
      label: "Microsoft Edge",
      executablePath: firstExisting(["/usr/bin/microsoft-edge", "/usr/bin/microsoft-edge-stable"]),
    },
    {
      id: "chromium",
      label: "Chromium",
      executablePath: firstExisting([
        "/usr/bin/chromium-browser",
        "/usr/bin/chromium",
        "/snap/bin/chromium",
      ]),
    },
  ];
}

function macosCandidates(): BrowserCandidate[] {
  return [
    {
      id: "chrome",
      channel: "chrome",
      label: "Google Chrome",
      executablePath: firstExisting([
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      ]),
    },
    {
      id: "brave",
      label: "Brave",
      executablePath: firstExisting([
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
      ]),
    },
    {
      id: "msedge",
      channel: "msedge",
      label: "Microsoft Edge",
      executablePath: firstExisting([
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      ]),
    },
    {
      id: "chromium",
      label: "Chromium",
      executablePath: firstExisting([
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
      ]),
    },
  ];
}

/** Ordered candidates that have a channel and/or an existing executable. */
export function listBrowserCandidates(host: HostKind = detectHost()): BrowserCandidate[] {
  const raw =
    host === "windows"
      ? windowsCandidates(hostHome())
      : host === "wsl"
        ? wslCandidates()
        : host === "macos"
          ? macosCandidates()
          : linuxCandidates();

  return raw.filter((c) => {
    // On WSL, Playwright channel=chrome looks for Linux Chrome — require a real path.
    if (host === "wsl") return Boolean(c.executablePath);
    return Boolean(c.channel || c.executablePath);
  });
}
