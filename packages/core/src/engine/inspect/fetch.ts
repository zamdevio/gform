import { request } from "playwright";
import { existsSync } from "node:fs";
import { GformError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import type { InspectFormOpts } from "../../types/inspect/index.js";
import { resolveAuthStoragePath } from "../browser/profiles.js";
import { assertGoogleFormsUrl } from "./url.js";
import { networkErrorMessage } from "./network.js";

export type FetchedFormHtml = {
  html: string;
  requestUrl: string;
  finalUrl: string;
  httpStatus: number;
  usedAuth: boolean;
  authProfile?: string;
};

/**
 * Fetch form HTML anonymously (`fetch`) or with a saved auth profile.
 * Auth path uses a headless page so file-upload constraint copy
 * (`Upload N supported file… Max N MB`) is hydrated into the HTML.
 */
export async function fetchFormHtml(
  url: string,
  opts: InspectFormOpts = {},
): Promise<FetchedFormHtml> {
  const { href } = assertGoogleFormsUrl(url);
  const wantAuth = Boolean(opts.auth || opts.authProfile || opts.storagePath);

  if (!wantAuth) {
    return fetchAnonymous(href);
  }

  let storagePath = opts.storagePath;
  let profile = opts.authProfile;
  if (!storagePath) {
    const resolved = resolveAuthStoragePath(opts.authProfile);
    storagePath = resolved.storagePath;
    profile = resolved.profile;
  }
  if (!existsSync(storagePath)) {
    throw new GformError(
      `Auth storage missing for profile "${profile ?? "?"}": ${storagePath}. Run: gform auth create`,
    );
  }

  logger.notice(
    `content · inspect with auth profile "${profile ?? "?"}"`,
    { auth: true, authProfile: profile ?? null },
  );

  try {
    return await fetchWithAuthBrowser(href, storagePath, profile);
  } catch (error) {
    logger.warn(
      `content · inspect browser hydrate failed — falling back to cookie GET (${error instanceof Error ? error.message : String(error)})`,
    );
    return fetchWithAuthRequest(href, storagePath, profile);
  }
}

async function fetchWithAuthBrowser(
  href: string,
  storagePath: string,
  profile: string | undefined,
): Promise<FetchedFormHtml> {
  const { launchChromium } = await import("../browser/launch.js");
  const launched = await launchChromium({
    headed: false,
    preferSystemBrowser: true,
    allowHeadlessFallback: true,
  });
  try {
    const context = await launched.browser.newContext({
      storageState: storagePath,
      locale: "en-US",
      extraHTTPHeaders: {
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    try {
      const page = await context.newPage();
      const response = await page.goto(href, {
        waitUntil: "domcontentloaded",
        timeout: 60_000,
      });
      // File constraint copy hydrates after paint.
      await page
        .locator('[jsname="EpCqVb"]')
        .first()
        .waitFor({ state: "attached", timeout: 8_000 })
        .catch(() => undefined);
      await new Promise((r) => setTimeout(r, 400));
      const html = await page.content();
      return {
        html,
        requestUrl: href,
        finalUrl: page.url(),
        httpStatus: response?.status() ?? 0,
        usedAuth: true,
        authProfile: profile,
      };
    } finally {
      await context.close().catch(() => undefined);
    }
  } finally {
    await launched.browser.close().catch(() => undefined);
  }
}

async function fetchWithAuthRequest(
  href: string,
  storagePath: string,
  profile: string | undefined,
): Promise<FetchedFormHtml> {
  const ctx = await request.newContext({
    storageState: storagePath,
    extraHTTPHeaders: {
      "Accept-Language": "en-US,en;q=0.9",
      "User-Agent":
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    },
  });
  try {
    const response = await ctx.get(href, { maxRedirects: 10 });
    const html = await response.text();
    return {
      html,
      requestUrl: href,
      finalUrl: response.url(),
      httpStatus: response.status(),
      usedAuth: true,
      authProfile: profile,
    };
  } catch (error) {
    throw new GformError(networkErrorMessage(error, new URL(href).hostname), {
      cause: error,
    });
  } finally {
    await ctx.dispose().catch(() => undefined);
  }
}

async function fetchAnonymous(href: string): Promise<FetchedFormHtml> {
  let response: Response;
  try {
    response = await fetch(href, {
      headers: {
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      },
      redirect: "follow",
    });
  } catch (error) {
    throw new GformError(networkErrorMessage(error, new URL(href).hostname), {
      cause: error,
    });
  }

  let html: string;
  try {
    html = await response.text();
  } catch (error) {
    throw new GformError(networkErrorMessage(error, new URL(href).hostname), {
      cause: error,
    });
  }

  return {
    html,
    requestUrl: href,
    finalUrl: response.url,
    httpStatus: response.status,
    usedAuth: false,
  };
}
