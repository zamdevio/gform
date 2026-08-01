import { existsSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import {
  chromium,
  type Browser,
  type BrowserContext,
  type Page,
} from "playwright";
import type { FormOptions } from "../config/types.js";
import { ConfigError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { defaultAuthPath, ensureGformLayout } from "../paths/home.js";

export type BrowserSession = {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  screenshotsDir?: string;
};

export type LaunchOverrides = {
  headed?: boolean;
  auth?: boolean;
  authPath?: string;
  screenshotsDir?: string;
};

function resolveStorageStatePath(pathValue: string): string {
  return isAbsolute(pathValue) ? pathValue : resolve(process.cwd(), pathValue);
}

export async function launchSession(
  options: FormOptions,
  overrides: LaunchOverrides = {},
): Promise<BrowserSession> {
  ensureGformLayout();
  const headed = overrides.headed ?? options.headed;

  const browser = await chromium.launch({
    headless: !headed,
    slowMo: options.slowMo,
  });

  let storageState: string | undefined;
  if (overrides.auth) {
    const resolved = resolveStorageStatePath(
      overrides.authPath ?? defaultAuthPath(),
    );
    if (!existsSync(resolved)) {
      throw new ConfigError(
        `Auth requested (--auth) but session not found: ${resolved}. Run: gform auth login`,
      );
    }
    storageState = resolved;
    logger.info(`Using Google session (--auth): ${resolved}`);
    logger.debug(`storageState path resolved → ${resolved}`);
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: options.locale,
    extraHTTPHeaders: {
      "Accept-Language": `${options.locale},en;q=0.9`,
    },
    ...(storageState ? { storageState } : {}),
  });
  context.setDefaultTimeout(options.timeoutMs);

  const page = await context.newPage();
  return {
    browser,
    context,
    page,
    screenshotsDir: overrides.screenshotsDir,
  };
}

export async function closeSession(session: BrowserSession): Promise<void> {
  await session.context.close().catch(() => undefined);
  await session.browser.close().catch(() => undefined);
}

/**
 * Keep the browser open for inspection. Process stays alive until the window
 * is closed or the user hits Ctrl+C. Call only AFTER manifests/logs are written.
 */
export async function waitUntilBrowserClosed(session: BrowserSession): Promise<void> {
  logger.warn("Browser left open for inspection. Artifacts/logs already saved.");
  logger.warn("Close the browser window, or press Ctrl+C, to exit.");

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      session.browser.off("disconnected", onDisconnected);
      process.off("SIGINT", onSignal);
      process.off("SIGTERM", onSignal);
      resolve();
    };

    const onDisconnected = () => finish();

    const onSignal = () => {
      process.exitCode = 130;
      void closeSession(session).finally(finish);
    };

    if (!session.browser.isConnected()) {
      finish();
      return;
    }

    session.browser.on("disconnected", onDisconnected);
    process.on("SIGINT", onSignal);
    process.on("SIGTERM", onSignal);
  });
}

export async function interactiveGoogleLogin(options: {
  path?: string;
  startUrl?: string;
}): Promise<string> {
  ensureGformLayout();
  const outPath = resolveStorageStatePath(options.path ?? defaultAuthPath());
  mkdirSync(dirname(outPath), { recursive: true });

  const browser = await chromium.launch({ headless: false, slowMo: 50 });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
    extraHTTPHeaders: {
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  const page = await context.newPage();

  const startUrl =
    options.startUrl ?? "https://accounts.google.com/ServiceLogin?hl=en";

  logger.info("Open browser and sign in to Google.");
  logger.info(`When done, return here and press Enter to save session → ${outPath}`);
  await page.goto(startUrl, { waitUntil: "domcontentloaded" });

  await waitForEnter();

  await context.storageState({ path: outPath });
  await context.close();
  await browser.close();

  logger.success(`Saved Google session to ${outPath}`);
  return outPath;
}

function waitForEnter(): Promise<void> {
  return new Promise((resolvePromise) => {
    process.stdin.resume();
    process.stdin.once("data", () => {
      process.stdin.pause();
      resolvePromise();
    });
  });
}
