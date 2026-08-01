/**
 * Detect a real Google signed-in session (not marketing / login redirects).
 */
import type { BrowserContext, Page } from "playwright";
import type { GoogleSessionInfo } from "../../types/auth/index.js";

export function urlLooksSignedOut(url: string): boolean {
  if (/accounts\.google\.com\/.*(ServiceLogin|signin|InteractiveLogin|AddSession|v3\/signin)/i.test(
    url,
  )) {
    return true;
  }
  // Public marketing page — common false “success” when not logged in.
  if (/google\.com\/account\/about/i.test(url)) return true;
  return false;
}

export function urlLooksSignedInArea(url: string): boolean {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host === "myaccount.google.com" || host.endsWith(".myaccount.google.com")) {
      return true;
    }
    if (host === "one.google.com") return true;
    return false;
  } catch {
    return false;
  }
}

async function hasGoogleAuthCookies(context: BrowserContext): Promise<boolean> {
  const cookies = await context.cookies([
    "https://www.google.com",
    "https://accounts.google.com",
    "https://myaccount.google.com",
  ]);
  const names = new Set(cookies.map((c) => c.name));
  // Any of these usually means a real Google login cookie jar.
  return (
    names.has("SID") ||
    names.has("__Secure-1PSID") ||
    names.has("__Secure-3PSID") ||
    names.has("SAPISID")
  );
}

async function extractEmail(page: Page, context: BrowserContext): Promise<{
  email?: string;
  label?: string;
}> {
  // ListAccounts — compact signal when cookies are present.
  try {
    const res = await context.request.get(
      "https://accounts.google.com/ListAccounts?gpsia=1&source=ogb&json=standard",
      { timeout: 12_000 },
    );
    const text = await res.text();
    const emails = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
    if (emails?.length) {
      return { email: emails[0]!.toLowerCase() };
    }
  } catch {
    // fall through
  }

  try {
    const dataEmail = await page
      .locator("[data-email]")
      .first()
      .getAttribute("data-email", { timeout: 2000 })
      .catch(() => null);
    if (dataEmail?.includes("@")) {
      return { email: dataEmail.trim().toLowerCase() };
    }
  } catch {
    // fall through
  }

  try {
    const aria = await page
      .locator('[aria-label*="@"]')
      .first()
      .getAttribute("aria-label", { timeout: 1500 })
      .catch(() => null);
    const m = aria?.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (m) return { email: m[0]!.toLowerCase() };
  } catch {
    // fall through
  }

  return {};
}

/**
 * Navigate + classify. Caller owns page lifecycle.
 * Prefer calling with a fresh navigation to myaccount.google.com.
 */
export async function inspectGoogleSession(
  page: Page,
  context: BrowserContext,
  opts?: { navigate?: boolean },
): Promise<GoogleSessionInfo> {
  if (opts?.navigate !== false) {
    await page.goto("https://myaccount.google.com/?hl=en", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await new Promise((r) => setTimeout(r, 1200));
  }

  const url = page.url();
  const cookiesOk = await hasGoogleAuthCookies(context);

  if (urlLooksSignedOut(url)) {
    return {
      signedIn: false,
      url,
      detail: `Not signed in (landed on ${url}). Finish Google sign-in, then try again.`,
    };
  }

  if (!urlLooksSignedInArea(url) && !cookiesOk) {
    return {
      signedIn: false,
      url,
      detail: `Not signed in (unexpected page ${url}; no Google auth cookies).`,
    };
  }

  if (!cookiesOk) {
    return {
      signedIn: false,
      url,
      detail:
        "Page looks like an account area but Google auth cookies are missing — sign-in incomplete.",
    };
  }

  if (!urlLooksSignedInArea(url)) {
    return {
      signedIn: false,
      url,
      detail: `Auth cookies present but not on myaccount.google.com (at ${url}). Re-verify after a full sign-in.`,
    };
  }

  const { email, label } = await extractEmail(page, context);
  if (!email) {
    // Cookies + myaccount without email: still treat as signed-in, but warn in detail.
    return {
      signedIn: true,
      url,
      detail: `Signed in (myaccount + cookies) but email could not be read — ${url}`,
    };
  }

  return {
    signedIn: true,
    email,
    label,
    url,
    detail: `Signed in as ${email}`,
  };
}
