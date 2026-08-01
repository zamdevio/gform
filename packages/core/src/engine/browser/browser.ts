import { existsSync, mkdirSync } from "node:fs";
import { ConfigError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import { ensureGformLayout } from "../../paths/home.js";
import {
  authProfileDir,
  authProfileStoragePath,
  safeSegment,
} from "../../paths/home.js";
import { localIso } from "../../utils/time.js";
import type { FormOptions } from "../../types/config/index.js";
import type { BrowserSession, LaunchOverrides } from "../../types/browser/index.js";
import {
  activateAuthProfile,
  ensureAuthLayout,
  profileCount,
  resolveAuthStoragePath,
  writeAuthProfileMeta,
} from "./profiles.js";
import {
  launchChromium,
  looksLikeGoogleRejectedSignIn,
  openSystemBrowser,
} from "./launch.js";
import { trackSession, untrackSession } from "./sessions.js";

export async function launchSession(
  options: FormOptions,
  overrides: LaunchOverrides = {},
): Promise<BrowserSession> {
  ensureGformLayout();
  const headed = overrides.headed ?? options.headed;

  const { browser } = await launchChromium({
    headed,
    slowMo: options.slowMo,
  });

  let storageState: string | undefined;
  if (overrides.auth) {
    const resolved = resolveAuthStoragePath(overrides.authProfile);
    storageState = resolved.storagePath;
    logger.info(`Using auth profile "${resolved.profile}"`);
    logger.debug(`storageState path resolved → ${resolved.storagePath}`);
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
  return trackSession({
    browser,
    context,
    page,
    screenshotsDir: overrides.screenshotsDir,
  });
}

export async function closeSession(session: BrowserSession): Promise<void> {
  untrackSession(session);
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

/** Interactive Google sign-in → new auth profile. Activates if first profile. */
export async function createAuthProfile(options: {
  name: string;
  startUrl?: string;
  /** Opt-in: also open the login URL in the OS default browser (cookies do not transfer). */
  openSystemBrowser?: boolean;
}): Promise<{ profile: string; storagePath: string; activated: boolean; channel: string }> {
  ensureAuthLayout();
  const raw = options.name.trim();
  const name = safeSegment(raw);
  if (!name || name !== raw) {
    throw new ConfigError(
      `Invalid auth profile name: ${options.name} (use letters, numbers, . _ -)`,
    );
  }
  const storagePath = authProfileStoragePath(name);
  if (existsSync(storagePath)) {
    throw new ConfigError(
      `Auth profile already exists: ${name}. Delete it first or pick another name.`,
    );
  }
  mkdirSync(authProfileDir(name), { recursive: true });

  const startUrl =
    options.startUrl ?? "https://accounts.google.com/ServiceLogin?hl=en";

  logger.info("Resolving system browser for Google sign-in…");
  const launched = await launchChromium({
    headed: true,
    slowMo: 50,
    preferSystemBrowser: true,
  });
  const { browser, channel, host, label } = launched;

  if (channel === "chromium") {
    logger.warn(
      `Using ${label} on host=${host}. Google often blocks this — install Chrome/Brave/Edge on the host OS.`,
    );
  } else {
    logger.info(`Using ${label} (host=${host})`);
  }

  if (options.openSystemBrowser) {
    logger.info("Opening login URL in OS default browser (reference only; cookies do not transfer)…");
    const opened = await openSystemBrowser(startUrl);
    if (!opened) {
      logger.warn(`Could not open system browser. Open manually: ${startUrl}`);
    }
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
    extraHTTPHeaders: {
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  const page = await context.newPage();

  logger.info("Navigating to Google sign-in…");
  await page.goto(startUrl, { waitUntil: "domcontentloaded" });
  logger.info(`When signed in, return here and press Enter to save profile "${name}"`);

  // Surface Google's automation block early.
  await new Promise((r) => setTimeout(r, 800));
  if (looksLikeGoogleRejectedSignIn(page.url())) {
    logger.error(
      'Google blocked this browser ("This browser or app may not be secure").',
    );
    logger.warn(
      "Install Google Chrome (not Chromium-only) and re-run `gform auth create` — we prefer channel=chrome.",
    );
    logger.warn(`Or open manually: ${startUrl}`);
  }

  await waitForEnter();

  if (looksLikeGoogleRejectedSignIn(page.url())) {
    await context.close().catch(() => undefined);
    await browser.close().catch(() => undefined);
    throw new ConfigError(
      "Google rejected sign-in in this browser. Install Chrome and retry `gform auth create`, or sign in with channel=chrome available.",
    );
  }

  await context.storageState({ path: storagePath });
  await context.close();
  await browser.close();

  const now = localIso();
  writeAuthProfileMeta(name, {
    name,
    createdAt: now,
    updatedAt: now,
    lastVerifiedAt: null,
  });

  const activated = profileCount() === 1;
  if (activated) activateAuthProfile(name);

  logger.success(`Saved auth profile "${name}" → ${storagePath}`);
  if (activated) logger.info(`Activated "${name}" (first profile).`);
  return { profile: name, storagePath, activated, channel };
}

/**
 * Load profile storageState and check Google account page still looks signed-in.
 */
export async function verifyAuthProfile(options: {
  profile?: string;
  headed?: boolean;
}): Promise<{ profile: string; ok: boolean; detail: string }> {
  ensureAuthLayout();
  const { profile, storagePath } = resolveAuthStoragePath(options.profile);
  const headed = options.headed ?? true;

  const { browser } = await launchChromium({
    headed,
    preferSystemBrowser: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
    storageState: storagePath,
  });
  const page = await context.newPage();

  try {
    await page.goto("https://myaccount.google.com/?hl=en", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await new Promise((r) => setTimeout(r, 1500));
    const url = page.url();
    const title = await page.title().catch(() => "");
    const looksLogin =
      /accounts\.google\.com\/.*(ServiceLogin|signin|InteractiveLogin)/i.test(url) ||
      /sign in/i.test(title);

    if (looksLogin) {
      return {
        profile,
        ok: false,
        detail: `Session expired or logged out (landed on ${url}). Run: gform auth create ${profile}`,
      };
    }

    writeAuthProfileMeta(profile, { lastVerifiedAt: localIso() });
    return {
      profile,
      ok: true,
      detail: `Signed-in session looks valid (${url})`,
    };
  } finally {
    await context.close().catch(() => undefined);
    await browser.close().catch(() => undefined);
  }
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
