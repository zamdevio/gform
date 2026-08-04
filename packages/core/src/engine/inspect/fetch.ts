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
 * Fetch form HTML anonymously (`fetch`) or with a saved auth profile
 * (Playwright APIRequestContext + storageState).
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
