/**
 * Detect a real Google signed-in session (not marketing / login redirects).
 * Network / timeout failures → inconclusive (never treat as logout).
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

export function classifyNavFailure(message: string): "timeout" | "network" | "navigation" {
  if (/timeout/i.test(message)) return "timeout";
  if (/net::|ERR_|ECONN|ENOTFOUND|EAI_AGAIN|socket|DNS/i.test(message)) {
    return "network";
  }
  return "navigation";
}

async function hasGoogleAuthCookies(context: BrowserContext): Promise<boolean> {
  const cookies = await context.cookies([
    "https://www.google.com",
    "https://accounts.google.com",
    "https://myaccount.google.com",
  ]);
  const names = new Set(cookies.map((c) => c.name));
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
    // fall through — email optional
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

function inconclusive(
  url: string,
  detail: string,
  kind: NonNullable<GoogleSessionInfo["kind"]>,
): GoogleSessionInfo {
  return {
    verdict: "inconclusive",
    signedIn: false,
    url,
    detail,
    kind,
  };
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
    try {
      await page.goto("https://myaccount.google.com/?hl=en", {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      await new Promise((r) => setTimeout(r, 1200));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const kind = classifyNavFailure(message);
      const url = page.url() || "(navigation failed)";
      return inconclusive(
        url,
        kind === "timeout"
          ? `Could not reach Google (timeout) — not treating as logged out. ${message}`
          : kind === "network"
            ? `Network error reaching Google — not treating as logged out. ${message}`
            : `Navigation failed — not treating as logged out. ${message}`,
        kind,
      );
    }
  }

  const url = page.url();
  if (/^chrome-error:\/\//i.test(url) || /^about:neterror/i.test(url)) {
    return inconclusive(
      url,
      "Browser error page while loading Google — not treating as logged out.",
      "network",
    );
  }

  let cookiesOk = false;
  try {
    cookiesOk = await hasGoogleAuthCookies(context);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return inconclusive(
      url,
      `Could not read cookies — not treating as logged out. ${message}`,
      "unknown",
    );
  }

  if (urlLooksSignedOut(url)) {
    return {
      verdict: "signed_out",
      signedIn: false,
      url,
      detail: `Not signed in (landed on ${url}). Re-run: gform auth create <name>`,
      kind: "logout",
    };
  }

  if (!urlLooksSignedInArea(url) && !cookiesOk) {
    return {
      verdict: "signed_out",
      signedIn: false,
      url,
      detail: `Not signed in (unexpected page ${url}; no Google auth cookies).`,
      kind: "logout",
    };
  }

  if (!cookiesOk) {
    return {
      verdict: "signed_out",
      signedIn: false,
      url,
      detail:
        "Page looks like an account area but Google auth cookies are missing — session invalid.",
      kind: "no_cookies",
    };
  }

  if (!urlLooksSignedInArea(url)) {
    // Cookies but weird landing — inconclusive rather than hard logout.
    return inconclusive(
      url,
      `Auth cookies present but not on myaccount.google.com (at ${url}). Retry verify when online.`,
      "unknown",
    );
  }

  const { email, label } = await extractEmail(page, context);
  if (!email) {
    return {
      verdict: "signed_in",
      signedIn: true,
      url,
      detail: `Signed in (myaccount + cookies) but email could not be read — ${url}`,
      kind: "ok",
    };
  }

  return {
    verdict: "signed_in",
    signedIn: true,
    email,
    label,
    url,
    detail: `Signed in as ${email}`,
    kind: "ok",
  };
}
