import { existsSync, mkdirSync, rmSync } from "node:fs";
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
import type { GoogleSessionInfo } from "../../types/auth/index.js";
import type { BrowserOpenId } from "../../types/system/index.js";
import { getDefaultBrowserId } from "../../system/index.js";
import {
  activateAuthProfile,
  ensureAuthLayout,
  findProfileByAccountEmail,
  profileCount,
  resolveAuthStoragePath,
  writeAuthProfileMeta,
} from "./profiles.js";
import {
  launchChromium,
  looksLikeGoogleRejectedSignIn,
  openSystemBrowser,
} from "./launch.js";
import { inspectGoogleSession } from "./session.js";
import { trackSession, untrackSession } from "./sessions.js";

export async function launchSession(
  options: FormOptions,
  overrides: LaunchOverrides = {},
): Promise<BrowserSession> {
  ensureGformLayout();
  const wantHeaded = Boolean(overrides.headed ?? options.headed);
  const requireGui = Boolean(overrides.requireGui);
  const savedDefault = getDefaultBrowserId();

  // Headed on WSL: Playwright's bundled Chromium often launches "headed" with no
  // visible window (same stuck `playwright cr`). Prefer browsers default / system
  // Chrome so WSLg actually shows a GUI — same policy as auth create.
  const launched = await launchChromium({
    headed: wantHeaded,
    slowMo: options.slowMo,
    allowHeadlessFallback: requireGui ? false : undefined,
    preferSystemBrowser: wantHeaded,
    preferId: wantHeaded ? (savedDefault ?? undefined) : undefined,
    preferAsk: overrides.preferAsk,
    onPreferAsk: overrides.onPreferAsk,
  });

  logger.notice(
    `browser · ${launched.headed ? "headed" : "headless"} · ${launched.label} (${launched.openId})`,
    {
      browserHeaded: launched.headed,
      browserOpenId: launched.openId,
    },
  );
  logger.debug(
    [
      "browser · launch",
      `openId=${launched.openId}`,
      `headed=${launched.headed}`,
      `channel=${launched.channel}`,
      `label=${launched.label}`,
      wantHeaded && savedDefault ? `preferDefault=${savedDefault}` : null,
      overrides.auth ? "auth=on" : "auth=off",
    ]
      .filter(Boolean)
      .join(" · "),
  );
  if (wantHeaded && launched.openId === "playwright") {
    logger.warn(
      "Headed run is using Playwright Chromium — on WSL this often has no visible window. Prefer: gform browsers default chrome",
    );
  }
  if (requireGui && !launched.headed) {
    throw new ConfigError(
      "--keep-open needs a visible headed browser. Re-run with --headed on a host with a working display (WSL: WSLg; try `gform browsers setup` / `--open playwright`).",
    );
  }

  let storageState: string | undefined;
  if (overrides.auth) {
    const resolved = resolveAuthStoragePath(overrides.authProfile);
    storageState = resolved.storagePath;
    logger.info(`Using auth profile "${resolved.profile}"`);
    logger.debug(`storageState path resolved → ${resolved.storagePath}`);
  }

  const context = await launched.browser.newContext({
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
    browser: launched.browser,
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
 * is closed or the user hits Ctrl+C / Ctrl+Z. Call only AFTER manifests/logs
 * are written. Callers should wrap with beginKeepOpenPhase / endKeepOpenPhase
 * so batch abort treats signals as a clean exit (not Interrupted / fail).
 */
export async function waitUntilBrowserClosed(session: BrowserSession): Promise<void> {
  logger.warn("Browser left open for inspection. Artifacts/logs already saved.");
  logger.warn("Close the browser window, or press Ctrl+C / Ctrl+Z, to exit.");

  await new Promise<void>((resolve) => {
    let settled = false;
    let poll: ReturnType<typeof setInterval> | undefined;

    const finish = (how: string) => {
      if (settled) return;
      settled = true;
      if (poll) clearInterval(poll);
      session.browser.off("disconnected", onDisconnected);
      session.context.off("close", onContextClose);
      session.page.off("close", onPageClose);
      logger.notice(`Keep-open · ${how}`);
      process.exitCode = 0;
      resolve();
    };

    const onDisconnected = () => finish("browser disconnected");
    const onContextClose = () => finish("context closed");
    const onPageClose = () => finish("page closed");

    if (!session.browser.isConnected() || session.page.isClosed()) {
      finish("already closed");
      return;
    }

    session.browser.on("disconnected", onDisconnected);
    session.context.on("close", onContextClose);
    session.page.on("close", onPageClose);

    // Backup: some Chromium builds don't fire disconnected when the last window closes.
    poll = setInterval(() => {
      if (settled) return;
      if (!session.browser.isConnected() || session.page.isClosed()) {
        finish("window closed");
      }
    }, 400);
  });
}

/** Interactive Google sign-in → new auth profile. Activates if first profile. */
export async function createAuthProfile(options: {
  name: string;
  startUrl?: string;
  /**
   * Playwright launch target for this create (`--open`).
   * Overrides `gform browsers default` when set.
   */
  openId?: BrowserOpenId;
  /** When openId is set, fail if that browser cannot launch. */
  requireOpenId?: boolean;
  /** Opt-in: also open the login URL in the OS default browser (cookies do not transfer). */
  openDefaultBrowser?: boolean;
}): Promise<{
  profile: string;
  storagePath: string;
  activated: boolean;
  channel: string;
  openId: BrowserOpenId;
  session: GoogleSessionInfo;
}> {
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
  const profileDir = authProfileDir(name);
  mkdirSync(profileDir, { recursive: true });

  const abortCreate = async (browser?: { close: () => Promise<void> }, context?: { close: () => Promise<void> }) => {
    await context?.close().catch(() => undefined);
    await browser?.close().catch(() => undefined);
    rmSync(profileDir, { recursive: true, force: true });
  };

  const startUrl =
    options.startUrl ?? "https://accounts.google.com/ServiceLogin?hl=en";

  const savedDefault = getDefaultBrowserId();
  const preferId = options.openId ?? savedDefault ?? undefined;
  const fromSavedDefault = Boolean(!options.openId && savedDefault);

  if (fromSavedDefault) {
    logger.info(
      `Using browsers default → ${savedDefault} (gform browsers default)`,
    );
  } else if (options.openId) {
    logger.info(`Using --open ${options.openId}`);
  } else {
    logger.info("Resolving browser for Google sign-in (auto discovery)…");
  }

  let browser: Awaited<ReturnType<typeof launchChromium>>["browser"] | undefined;
  try {
    const launched = await launchChromium({
      headed: true,
      slowMo: 50,
      preferSystemBrowser: true,
      preferId,
      requirePreferId: Boolean(options.requireOpenId && options.openId),
      // Sign-in needs a real window — do not silently drop to headless.
      allowHeadlessFallback: false,
    });
    browser = launched.browser;
    const { channel, host, label, openId } = launched;

    if (channel === "chromium" || openId === "playwright") {
      logger.warn(
        `Using ${label} on host=${host}. Google often blocks this — prefer Chrome via gform browsers default chrome.`,
      );
    } else {
      logger.info(`Using ${label} (host=${host}, id=${openId})`);
    }

    const openRef = Boolean(options.openDefaultBrowser);
    if (openRef) {
      logger.info(
        "Opening login URL in OS default browser (reference only; cookies do not transfer)…",
      );
      const opened = await openSystemBrowser(startUrl);
      if (!opened) {
        logger.warn(`Could not open OS default browser. Open manually: ${startUrl}`);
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
    logger.info(
      `Sign in fully in the browser window, then press Enter here to save profile "${name}"`,
    );

    await new Promise((r) => setTimeout(r, 800));
    if (looksLikeGoogleRejectedSignIn(page.url())) {
      logger.error(
        'Google blocked this browser ("This browser or app may not be secure").',
      );
      logger.warn(
        "Install Google Chrome (not Chromium-only) and re-run `gform auth create`.",
      );
      logger.warn(`Or open manually: ${startUrl}`);
    }

    await waitForEnter();

    if (looksLikeGoogleRejectedSignIn(page.url())) {
      await abortCreate(browser, context);
      throw new ConfigError(
        "Google rejected sign-in in this browser. Install Chrome and retry `gform auth create`.",
      );
    }

    logger.info("Checking that the session is really signed in…");
    const session = await inspectGoogleSession(page, context, { navigate: true });
    if (session.verdict !== "signed_in") {
      await abortCreate(browser, context);
      throw new ConfigError(
        session.verdict === "inconclusive"
          ? `Not saving profile "${name}" (could not confirm session): ${session.detail}`
          : `Not saving profile "${name}": ${session.detail}`,
      );
    }

    if (session.email) {
      const dup = findProfileByAccountEmail(session.email, { exclude: name });
      if (dup) {
        await abortCreate(browser, context);
        throw new ConfigError(
          `Google account ${session.email} is already saved as auth profile "${dup.name}". ` +
            `Delete it first: gform auth delete ${dup.name} --yes`,
        );
      }
    } else {
      logger.warn(
        "Signed in but could not read the account email — duplicate-account checks skipped.",
      );
    }

    await context.storageState({ path: storagePath });
    await context.close();
    await browser.close();
    browser = undefined;

    const now = localIso();
    writeAuthProfileMeta(name, {
      name,
      createdAt: now,
      updatedAt: now,
      lastVerifiedAt: now,
      lastVerifyAt: now,
      lastVerifyStatus: "ok",
      lastVerifyDetail: session.detail,
      accountEmail: session.email ?? null,
      accountLabel: session.label ?? null,
    });

    const activated = profileCount() === 1;
    if (activated) activateAuthProfile(name);

    logger.success(`Saved auth profile "${name}" → ${storagePath}`);
    if (session.email) logger.info(`Account ${session.email}`);
    if (activated) logger.info(`Activated "${name}" (first profile).`);
    return { profile: name, storagePath, activated, channel, openId, session };
  } catch (error) {
    if (browser) await browser.close().catch(() => undefined);
    if (existsSync(profileDir) && !existsSync(storagePath)) {
      rmSync(profileDir, { recursive: true, force: true });
    }
    throw error;
  }
}

/**
 * Load profile storageState and check Google account page still looks signed-in.
 * Mutates profile meta: ok → refresh email/verified; signed_out → mark invalid;
 * inconclusive (network/timeout) → record attempt only (never treat as logout).
 */
export async function verifyAuthProfile(options: {
  profile?: string;
  headed?: boolean;
}): Promise<{
  profile: string;
  ok: boolean;
  /** True when network/timeout prevented a decisive check. */
  inconclusive: boolean;
  detail: string;
  session: GoogleSessionInfo;
  duplicateOf?: string;
}> {
  ensureAuthLayout();
  const { profile, storagePath } = resolveAuthStoragePath(options.profile);
  const headed = options.headed ?? true;
  const preferId = getDefaultBrowserId() ?? undefined;
  const now = localIso();

  let browser: Awaited<ReturnType<typeof launchChromium>>["browser"] | undefined;
  try {
    const launched = await launchChromium({
      headed,
      preferSystemBrowser: true,
      preferId,
    });
    browser = launched.browser;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const session: GoogleSessionInfo = {
      verdict: "inconclusive",
      signedIn: false,
      url: "(browser launch failed)",
      detail: `Could not launch browser for verify — not treating as logged out. ${message}`,
      kind: "unknown",
    };
    writeAuthProfileMeta(profile, {
      lastVerifyAt: now,
      lastVerifyStatus: "inconclusive",
      lastVerifyDetail: session.detail,
    });
    return {
      profile,
      ok: false,
      inconclusive: true,
      detail: session.detail,
      session,
    };
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
    storageState: storagePath,
  });
  const page = await context.newPage();

  try {
    const session = await inspectGoogleSession(page, context, { navigate: true });

    if (session.verdict === "inconclusive") {
      writeAuthProfileMeta(profile, {
        lastVerifyAt: now,
        lastVerifyStatus: "inconclusive",
        lastVerifyDetail: session.detail,
      });
      return {
        profile,
        ok: false,
        inconclusive: true,
        detail: session.detail,
        session,
      };
    }

    if (session.verdict === "signed_out") {
      writeAuthProfileMeta(profile, {
        lastVerifyAt: now,
        lastVerifyStatus: "invalid",
        lastVerifyDetail: session.detail,
        // Keep lastVerifiedAt / email for history; mark invalid for doctor/list.
      });
      return {
        profile,
        ok: false,
        inconclusive: false,
        detail: session.detail,
        session,
      };
    }

    let duplicateOf: string | undefined;
    if (session.email) {
      const dup = findProfileByAccountEmail(session.email, { exclude: profile });
      if (dup) duplicateOf = dup.name;
    }

    writeAuthProfileMeta(profile, {
      lastVerifiedAt: now,
      lastVerifyAt: now,
      lastVerifyStatus: "ok",
      lastVerifyDetail: session.detail,
      accountEmail: session.email ?? null,
      accountLabel: session.label ?? null,
    });

    return {
      profile,
      ok: true,
      inconclusive: false,
      detail: session.detail,
      session,
      duplicateOf,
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
