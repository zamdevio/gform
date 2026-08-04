import { ConfigError } from "../../utils/errors.js";

export type ValidatedFormUrl = {
  /** Normalized URL with hl=en (for fetch). */
  href: string;
  host: string;
};

/**
 * Validate a Google Forms responder URL **before** any network call.
 * Rejects non-Forms hosts and non-http(s) schemes.
 */
export function assertGoogleFormsUrl(raw: string): ValidatedFormUrl {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new ConfigError("Form URL is empty.");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ConfigError(
      `Invalid URL — not a usable address: ${trimmed.slice(0, 120)}`,
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ConfigError(
      `Invalid URL scheme "${parsed.protocol}" — expected https:// (Google Forms).`,
    );
  }

  const host = parsed.hostname.toLowerCase();
  const isFormsGle = host === "forms.gle" || host.endsWith(".forms.gle");
  const isDocsForms =
    (host === "docs.google.com" || host === "www.docs.google.com") &&
    /\/forms\//i.test(parsed.pathname);

  if (!isFormsGle && !isDocsForms) {
    throw new ConfigError(
      `Not a Google Forms URL (got host "${host}"). Expected docs.google.com/forms/…/viewform or forms.gle/…`,
    );
  }

  // Edit / preview links still often work as viewform if path is viewform;
  // warn-shaped tip is handled by callers via notes — we still allow viewform.
  if (isDocsForms && /\/edit\/?$/i.test(parsed.pathname)) {
    throw new ConfigError(
      "That looks like a Forms editor URL (/edit). Open the form → Send → copy the responder link (/viewform), then retry.",
    );
  }

  parsed.searchParams.set("hl", "en");
  return { href: parsed.toString(), host };
}
