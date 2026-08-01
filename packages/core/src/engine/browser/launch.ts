/**
 * Browser launch helpers — host-aware Chrome/Brave/Edge discovery.
 * WSL resolves Windows browser .exe under /mnt/c/… (GUI on the Windows side).
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { promisify } from "node:util";
import { chromium, type Browser } from "playwright";
import { logger } from "../../utils/logger.js";
import { detectHost, listBrowserCandidates } from "../../system/index.js";
import type {
  BrowserCandidate,
  HostKind,
  LaunchChannel,
} from "../../types/system/index.js";

const execFileAsync = promisify(execFile);

const AUTH_LAUNCH_ARGS = ["--disable-blink-features=AutomationControlled"];

async function tryLaunchCandidate(
  candidate: BrowserCandidate,
  opts: { headless: boolean; slowMo: number },
): Promise<Browser | null> {
  const common = {
    headless: opts.headless,
    slowMo: opts.slowMo,
    args: AUTH_LAUNCH_ARGS,
  };

  // On WSL, Playwright channel=chrome looks for Linux Chrome — prefer exe path.
  const host = detectHost();
  if (host !== "wsl" && candidate.channel) {
    try {
      return await chromium.launch({ ...common, channel: candidate.channel });
    } catch {
      // try executable
    }
  }

  if (candidate.executablePath && existsSync(candidate.executablePath)) {
    try {
      return await chromium.launch({
        ...common,
        executablePath: candidate.executablePath,
      });
    } catch {
      return null;
    }
  }
  return null;
}

export async function launchChromium(opts: {
  headed: boolean;
  slowMo?: number;
  /** Prefer real Chrome/Brave/Edge for Google sign-in. */
  preferSystemBrowser?: boolean;
}): Promise<{
  browser: Browser;
  channel: LaunchChannel;
  host: HostKind;
  label: string;
  executablePath?: string;
}> {
  const slowMo = opts.slowMo ?? 0;
  const headless = !opts.headed;
  const host = detectHost();

  if (opts.preferSystemBrowser) {
    const candidates = listBrowserCandidates(host);
    logger.debug(
      `host=${host} browser candidates=${candidates.map((c) => c.label).join(" | ") || "(none)"}`,
    );

    for (const candidate of candidates) {
      const browser = await tryLaunchCandidate(candidate, { headless, slowMo });
      if (!browser) continue;
      const channel: LaunchChannel = candidate.executablePath
        ? "executable"
        : candidate.channel ?? "chromium";
      logger.info(`Launching ${candidate.label}${candidate.executablePath ? ` (${candidate.executablePath})` : ""}`);
      return {
        browser,
        channel,
        host,
        label: candidate.label,
        executablePath: candidate.executablePath,
      };
    }

    if (candidates.length === 0) {
      logger.warn(
        `No system Chrome/Brave/Edge paths on host=${host}. Falling back to Playwright Chromium.`,
      );
    } else {
      logger.warn(
        `Found browser path(s) on host=${host} but launch failed — falling back to Playwright Chromium.`,
      );
      logger.debug(
        `tried: ${candidates.map((c) => c.executablePath || c.channel || c.label).join(" | ")}`,
      );
    }
    if (host === "wsl") {
      logger.warn(
        "WSL tip: Windows .exe launch from WSL can fail; Playwright Chromium inside WSL is OK if Google accepts it. Or install a Linux Chrome in WSL.",
      );
    }
  }

  const browser = await chromium.launch({
    headless,
    slowMo,
    args: opts.preferSystemBrowser ? AUTH_LAUNCH_ARGS : undefined,
  });
  return {
    browser,
    channel: "chromium",
    host,
    label: "Playwright Chromium",
  };
}

/** Open a URL in the host GUI browser (hint only — cookies do not transfer). */
export async function openSystemBrowser(url: string): Promise<boolean> {
  const host = detectHost();
  try {
    if (host === "macos") {
      await execFileAsync("open", [url]);
      return true;
    }
    if (host === "windows") {
      await execFileAsync("cmd", ["/c", "start", "", url]);
      return true;
    }
    if (host === "wsl") {
      // Open on the Windows side — xdg-open inside WSL often does nothing useful.
      const cmd = existsSync("/mnt/c/Windows/System32/cmd.exe")
        ? "/mnt/c/Windows/System32/cmd.exe"
        : "cmd.exe";
      try {
        await execFileAsync(cmd, ["/c", "start", "", url]);
        return true;
      } catch {
        // fall through
      }
      try {
        await execFileAsync("wslview", [url]);
        return true;
      } catch {
        // fall through
      }
    }
    await execFileAsync("xdg-open", [url]);
    return true;
  } catch {
    return false;
  }
}

export function looksLikeGoogleRejectedSignIn(url: string): boolean {
  return /accounts\.google\.com\/.*signin\/rejected/i.test(url);
}
