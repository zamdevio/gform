/**
 * Host-aware setup plans for `gform browsers setup`.
 * Plans are pure data — CLI may print and/or execute commands.
 */
import { BROWSER_OPEN_IDS } from "../../shared/constants/index.js";
import type {
  BrowserOpenId,
  BrowserSetupPlan,
  HostKind,
} from "../../types/system/index.js";
import { detectHost } from "../host.js";
import { browserOpenLabel, listBrowserTargets } from "./targets.js";

const CHROME_DEB_URL =
  "https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb";
const CHROME_DEB_PATH = "/tmp/google-chrome-stable_current_amd64.deb";

export function getHostArch(): string {
  return process.arch;
}

function isAmd64(arch: string): boolean {
  return arch === "x64" || arch === "x86_64";
}

function planChrome(
  host: HostKind,
  arch: string,
  force: boolean,
): BrowserSetupPlan {
  const target = listBrowserTargets(host).find((t) => t.id === "chrome")!;
  const base = {
    id: "chrome" as const,
    label: browserOpenLabel("chrome"),
    host,
    arch,
    status: target.status,
    executablePath: target.executablePath,
  };

  if (host === "windows" || host === "macos") {
    return {
      ...base,
      setupSupported: true,
      action: "manual",
      headline:
        host === "windows"
          ? "Install Google Chrome for Windows (native), then re-run browsers list"
          : "Install Google Chrome for macOS, then re-run browsers list",
      notes: [
        "Playwright can drive native Chrome via channel=chrome once installed.",
        "Download: https://www.google.com/chrome/",
      ],
      commands: [],
      suggestDefault: true,
    };
  }

  // linux + wsl
  if (!isAmd64(arch)) {
    return {
      ...base,
      setupSupported: false,
      action: "unsupported",
      headline: `Google Chrome .deb is amd64-only (this arch=${arch})`,
      notes: [
        "Use Chromium/Firefox or run gform on an amd64 host.",
        "Playwright bundled Chromium may still work: gform browsers setup playwright",
      ],
      commands: [],
      suggestDefault: false,
    };
  }

  if (target.status === "ready" && !force) {
    return {
      ...base,
      setupSupported: true,
      action: "noop-ready",
      headline: "Google Chrome already looks ready for Playwright",
      notes: [
        target.executablePath
          ? `Path: ${target.executablePath}`
          : "Chrome channel available",
        "Tip: gform browsers default chrome",
        "Force reinstall: gform browsers setup chrome --force",
      ],
      commands: [],
      suggestDefault: true,
    };
  }

  const notes: string[] = [];
  if (host === "wsl" && target.status === "found") {
    notes.push(
      "Windows Chrome is visible under /mnt/c/… but Playwright cannot CDP-control it from WSL.",
    );
    notes.push(
      "This setup installs Google Chrome inside the Linux/WSL environment (apt .deb).",
    );
  } else if (target.status === "missing") {
    notes.push("No Chrome executable discovered on this Linux/WSL host yet.");
  }
  notes.push("Requires sudo for apt. Official package from Google (not Snap).");
  notes.push("Needs a GUI/display for headed auth create after install.");

  return {
    ...base,
    setupSupported: true,
    action: "install-linux-chrome-deb",
    headline:
      host === "wsl"
        ? "Install Linux Chrome in WSL (so Playwright can control it)"
        : "Install Google Chrome via official .deb + apt",
    notes,
    commands: [
      `wget -O ${CHROME_DEB_PATH} ${CHROME_DEB_URL}`,
      `sudo apt-get install -y ${CHROME_DEB_PATH}`,
    ],
    suggestDefault: true,
  };
}

function planPlaywright(
  host: HostKind,
  arch: string,
  force: boolean,
): BrowserSetupPlan {
  const target = listBrowserTargets(host).find((t) => t.id === "playwright")!;
  if (target.status === "ready" && !force) {
    return {
      id: "playwright",
      label: browserOpenLabel("playwright"),
      host,
      arch,
      status: target.status,
      setupSupported: true,
      action: "noop-ready",
      headline: "Playwright Chromium already marked ready — nothing to install",
      notes: [
        "Re-install only if browsers are missing: gform browsers setup playwright --force",
        "Google often blocks sign-in in Chrome for Testing — prefer real Chrome when possible.",
      ],
      commands: [],
      suggestDefault: false,
    };
  }
  return {
    id: "playwright",
    label: browserOpenLabel("playwright"),
    host,
    arch,
    status: target.status,
    setupSupported: true,
    action: "install-playwright-chromium",
    headline: force
      ? "Force re-install Playwright’s bundled Chromium"
      : "Ensure Playwright’s bundled Chromium is installed",
    notes: [
      "Useful fallback when system Chrome is missing or WSL→Windows .exe is not controllable.",
      "Google often blocks sign-in in Chrome for Testing — prefer real Chrome when possible.",
    ],
    commands: ["npx --yes playwright install chromium"],
    suggestDefault: false,
  };
}

function planManual(
  id: Exclude<BrowserOpenId, "chrome" | "playwright">,
  host: HostKind,
  arch: string,
): BrowserSetupPlan {
  const target = listBrowserTargets(host).find((t) => t.id === id)!;
  const tips: Record<typeof id, string[]> = {
    brave: [
      "Linux: https://brave.com/linux/ (apt repo) or download the .deb",
      "WSL: install Brave inside Linux — Windows Brave under /mnt/c is found-only for Playwright",
    ],
    msedge: [
      "Linux: Microsoft’s Edge apt repo / .deb for amd64",
      "WSL: prefer Linux Edge or Chrome; Windows Edge under /mnt/c is found-only",
    ],
    chromium: [
      "Ubuntu: snap install chromium  (or distro chromium packages)",
      "Note: Chromium ≠ Google Chrome; Google sign-in may still be picky",
    ],
  };

  if (target.status === "ready") {
    return {
      id,
      label: browserOpenLabel(id),
      host,
      arch,
      status: target.status,
      executablePath: target.executablePath,
      setupSupported: true,
      action: "noop-ready",
      headline: `${browserOpenLabel(id)} already looks ready`,
      notes: target.executablePath ? [`Path: ${target.executablePath}`] : [],
      commands: [],
      suggestDefault: true,
    };
  }

  return {
    id,
    label: browserOpenLabel(id),
    host,
    arch,
    status: target.status,
    executablePath: target.executablePath,
    setupSupported: true,
    action: "manual",
    headline:
      target.status === "found"
        ? `${browserOpenLabel(id)} found but not Playwright-ready — install a native Linux build`
        : `Manual install for ${browserOpenLabel(id)} (guided installer not automated yet)`,
    notes: tips[id],
    commands: [],
    suggestDefault: true,
  };
}

export function getBrowserSetupPlan(
  id: BrowserOpenId,
  host: HostKind = detectHost(),
  arch: string = getHostArch(),
  opts?: { force?: boolean },
): BrowserSetupPlan {
  const force = Boolean(opts?.force);
  if (id === "chrome") return planChrome(host, arch, force);
  if (id === "playwright") return planPlaywright(host, arch, force);
  return planManual(id, host, arch);
}

export function listBrowserSetupPlans(
  host: HostKind = detectHost(),
  arch: string = getHostArch(),
  opts?: { force?: boolean },
): BrowserSetupPlan[] {
  return BROWSER_OPEN_IDS.map((id) => getBrowserSetupPlan(id, host, arch, opts));
}

export const CHROME_SETUP_DEB = {
  url: CHROME_DEB_URL,
  path: CHROME_DEB_PATH,
} as const;
