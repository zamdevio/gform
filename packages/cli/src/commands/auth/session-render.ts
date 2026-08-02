import type { AuthVerifyStatus, GoogleSessionInfo } from "@zamdevio/gform-core";
import { listing } from "../../shared/listing/index.js";
import { linkUrl } from "../../shared/link/index.js";
import { style } from "../../shared/style.js";
import { formatVerifyStatus } from "./status.js";

/** Primary listing block for a probed Google session. */
export function renderSessionInfo(
  session: GoogleSessionInfo,
  opts?: {
    duplicateOf?: string;
    profile?: string;
    /** Status written to meta.json after this probe (create/verify). */
    savedStatus?: AuthVerifyStatus;
  },
): void {
  listing.blank();
  listing.section("Session");
  listing.meta({
    profile: opts?.profile,
    verdict: session.verdict,
    status: session.signedIn
      ? "signed-in"
      : session.verdict === "inconclusive"
        ? "inconclusive"
        : "not signed-in",
    kind: session.kind,
    email: session.email ?? "(unknown)",
    label: session.label,
    url: session.url ? linkUrl(session.url) : undefined,
  });
  if (opts?.savedStatus) {
    listing.blank();
    listing.section("Saved meta");
    listing.meta({
      lastVerifyStatus: opts.savedStatus,
    });
    listing.bullet(`meta → ${formatVerifyStatus(opts.savedStatus)}`);
  }
  if (opts?.duplicateOf) {
    listing.blank();
    listing.bullet(
      style.warn(
        `Same Google account already stored as profile "${opts.duplicateOf}"`,
      ),
    );
  }
}
