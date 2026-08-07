/**
 * Browser launch helpers — host-aware Chrome/Brave/Edge discovery.
 * WSL resolves Windows browser .exe under /mnt/c/… (GUI on the Windows side).
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { promisify } from "node:util";
import { chromium, type Browser } from "playwright";
import {
  detectHost,
  findCandidateForOpenId,
  listBrowserCandidates,
  browserOpenLabel,
} from "../../system/index.js";
import type {
  BrowserCandidate,
  BrowserOpenId,
  BrowserProbeResult,
  LaunchChannel,
} from "../../types/system/index.js";
import type { LaunchChromiumOpts, LaunchResult } from "../../types/browser/index.js";
import { ConfigError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import { preferAskChoice } from "../run/prefer-ask.js";

const execFileAsync = promisify(execFile);

const AUTH_LAUNCH_ARGS = ["--disable-blink-features=AutomationControlled"];

/**
 * gform owns SIGINT/SIGTERM via run abort / keep-open handlers.
 * Playwright's defaults close the browser AND can abort the Node process
 * before the CLI prints the run summary / footer.
 */
const OWN_SIGNALS = {
  handleSIGINT: false,
  handleSIGTERM: false,
  handleSIGHUP: false,
} as const;

/** Keep human logs short — Playwright dumps full arg lists. */
function summarizeLaunchError(message: string): string {
  const pipe = /Remote debugging pipe file descriptors are not open/i.test(
    message,
  );
  const first =
    message
      .split("\n")
      .map((l) => l.trim())
      .find(
        (l) =>
          l.length > 0 &&
          !l.startsWith("<launching>") &&
          !l.startsWith("- <launching>") &&
          !l.startsWith("Browser logs:") &&
          !l.startsWith("Call log:"),
      ) ?? message.slice(0, 200);

  if (pipe) {
    return (
      "Playwright cannot CDP-control this browser (remote debugging pipe not open). " +
      "On WSL this is typical for Windows .exe under /mnt/c/…"
    );
  }
  // Drop huge single-line launch argv noise
  if (first.length > 220) return `${first.slice(0, 200)}…`;
  return first;
}

/** Display / GUI missing — safe to retry headless for ordinary runs. */
export function looksLikeDisplayFailure(message: string): boolean {
  return /cannot open display|no display|missing x server|\bDISPLAY\b|ozoneplatform|failed to connect to the (?:display|wayland)|wayland|Unable to open X|Gtk:|GDK_|headless.?shell|GPU process isn't usable|Failed to create GPU/i.test(
    message,
  );
}

async function tryLaunchCandidate(
  candidate: BrowserCandidate,
  opts: { headless: boolean; slowMo: number },
): Promise<{ browser: Browser } | { error: string }> {
  const common = {
    headless: opts.headless,
    slowMo: opts.slowMo,
    args: AUTH_LAUNCH_ARGS,
    ...OWN_SIGNALS,
  };

  // On WSL, Playwright channel=chrome looks for Linux Chrome — prefer exe path.
  const host = detectHost();
  let lastError = "";

  if (host !== "wsl" && candidate.channel) {
    try {
      return { browser: await chromium.launch({ ...common, channel: candidate.channel }) };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }

  if (candidate.executablePath && existsSync(candidate.executablePath)) {
    try {
      return {
        browser: await chromium.launch({
          ...common,
          executablePath: candidate.executablePath,
        }),
      };
    } catch (error) {
      const raw = error instanceof Error ? error.message : String(error);
      lastError = summarizeLaunchError(raw);
      if (host === "wsl" && candidate.executablePath.startsWith("/mnt/")) {
        lastError +=
          " Tip: use --open playwright, install Chrome inside WSL, or run gform on native Windows/macOS/Linux.";
      }
      return { error: lastError };
    }
  }

  return {
    error:
      lastError ||
      `No launchable path for ${candidate.label}` +
        (candidate.executablePath ? ` (${candidate.executablePath})` : ""),
  };
}

async function launchPlaywrightBundled(opts: {
  headless: boolean;
  slowMo: number;
}): Promise<Browser> {
  return chromium.launch({
    headless: opts.headless,
    slowMo: opts.slowMo,
    args: AUTH_LAUNCH_ARGS,
    ...OWN_SIGNALS,
  });
}

async function launchChromiumOnce(
  opts: LaunchChromiumOpts,
): Promise<Omit<LaunchResult, "headed">> {
  const slowMo = opts.slowMo ?? 0;
  const headless = !opts.headed;
  const host = detectHost();
  const launchOpts = { headless, slowMo };

  if (opts.preferId) {
    const id = opts.preferId;
    if (id === "playwright") {
      const browser = await launchPlaywrightBundled(launchOpts);
      return {
        browser,
        channel: "chromium",
        host,
        label: browserOpenLabel("playwright"),
        openId: "playwright",
      };
    }

    const candidate = findCandidateForOpenId(id, host);
    if (candidate) {
      const launched = await tryLaunchCandidate(candidate, launchOpts);
      if ("browser" in launched) {
        const channel: LaunchChannel = candidate.executablePath
          ? "executable"
          : candidate.channel ?? "chromium";
        logger.info(
          `Launching ${candidate.label}${candidate.executablePath ? ` (${candidate.executablePath})` : ""}`,
        );
        return {
          browser: launched.browser,
          channel,
          host,
          label: candidate.label,
          executablePath: candidate.executablePath,
          openId: id,
        };
      }
      if (opts.requirePreferId) {
        throw new ConfigError(
          `Browser "${id}" failed to launch on host=${host}.\n${launched.error}\nRun: gform browsers check ${id}`,
        );
      }
      logger.warn(`Preferred browser "${id}" failed to launch — falling back.`);
      logger.debug(launched.error);
    } else if (opts.requirePreferId) {
      throw new ConfigError(
        `Browser "${id}" not found on host=${host}. Run: gform browsers list`,
      );
    } else {
      logger.warn(
        `Preferred browser "${id}" unavailable on host=${host} — falling back to auto discovery.`,
      );
    }
  }

  if (opts.preferSystemBrowser || opts.preferId) {
    const candidates = listBrowserCandidates(host);
    logger.debug(
      `host=${host} browser candidates=${candidates.map((c) => c.label).join(" | ") || "(none)"}`,
    );

    for (const candidate of candidates) {
      const launched = await tryLaunchCandidate(candidate, launchOpts);
      if (!("browser" in launched)) continue;
      const channel: LaunchChannel = candidate.executablePath
        ? "executable"
        : candidate.channel ?? "chromium";
      logger.info(
        `Launching ${candidate.label}${candidate.executablePath ? ` (${candidate.executablePath})` : ""}`,
      );
      return {
        browser: launched.browser,
        channel,
        host,
        label: candidate.label,
        executablePath: candidate.executablePath,
        openId: candidate.id,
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

  const browser = await launchPlaywrightBundled(launchOpts);
  return {
    browser,
    channel: "chromium",
    host,
    label: browserOpenLabel("playwright"),
    openId: "playwright",
  };
}

/**
 * Launch a Playwright-controlled Chromium-family browser.
 * `preferId` tries that target first; `requirePreferId` fails hard if it cannot launch.
 * Headed failures that look like a missing GUI fall back to headless unless
 * `allowHeadlessFallback: false` (auth create / keep-open).
 */
export async function launchChromium(opts: LaunchChromiumOpts): Promise<LaunchResult> {
  const allowFallback = opts.allowHeadlessFallback !== false;
  try {
    const result = await launchChromiumOnce(opts);
    return { ...result, headed: opts.headed };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (opts.headed && allowFallback && looksLikeDisplayFailure(message)) {
      if (opts.preferAsk) {
        const picked = await preferAskChoice(
          { preferAsk: true, onPreferAsk: opts.onPreferAsk },
          {
            id: "browser-headed-fallback",
            question: "Headed GUI failed to open — fall back to headless?",
            choices: [
              {
                name: "Fall back to headless",
                value: "fallback-headless",
                description: "Continue without a visible window",
              },
              {
                name: "Abort run",
                value: "abort",
                description: "Fix display / browsers default, then re-run --headed",
              },
            ],
          },
        );
        if (picked !== "fallback-headless") {
          throw new ConfigError(
            `prefer-ask · aborted headed launch.\n${summarizeLaunchError(message)}\n` +
              "Fix your display (WSL: WSLg / `gform browsers default chrome`), then re-run with --headed.",
          );
        }
      }
      logger.warn(
        "Headed browser failed to open a GUI window — falling back to headless. Pass a working display, or omit --headed.",
      );
      logger.debug(summarizeLaunchError(message));
      const result = await launchChromiumOnce({ ...opts, headed: false });
      return { ...result, headed: false };
    }
    if (opts.headed && !allowFallback && looksLikeDisplayFailure(message)) {
      throw new ConfigError(
        `Headed browser could not open a GUI window on this host.\n${summarizeLaunchError(message)}\n` +
          "Fix your display (WSL: WSLg / Windows browser; Linux: DISPLAY/Wayland), or run without --keep-open / --headed when the command allows it.",
      );
    }
    throw error;
  }
}

/** Headless launch+close smoke test for a target id. */
export async function probeBrowser(id: BrowserOpenId): Promise<BrowserProbeResult> {
  const started = Date.now();
  const host = detectHost();
  const label = browserOpenLabel(id);
  try {
    const launched = await launchChromium({
      headed: false,
      slowMo: 0,
      preferId: id,
      requirePreferId: true,
      preferSystemBrowser: true,
      allowHeadlessFallback: false,
    });
    await launched.browser.close().catch(() => undefined);
    return {
      id,
      label: launched.label,
      ok: true,
      durationMs: Date.now() - started,
      host,
    };
  } catch (error) {
    return {
      id,
      label,
      ok: false,
      durationMs: Date.now() - started,
      host,
      error: error instanceof Error ? error.message : String(error),
    };
  }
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
