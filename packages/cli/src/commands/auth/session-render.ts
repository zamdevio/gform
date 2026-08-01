import type { GoogleSessionInfo } from "@zamdevio/gform-core";
import { listing } from "../../shared/listing/index.js";
import { style } from "../../shared/style.js";

/** Primary listing block for a probed Google session. */
export function renderSessionInfo(
  session: GoogleSessionInfo,
  opts?: { duplicateOf?: string; profile?: string },
): void {
  listing.blank();
  listing.section("Session");
  listing.meta({
    profile: opts?.profile,
    status: session.signedIn ? "signed-in" : "not signed-in",
    email: session.email ?? "(unknown)",
    label: session.label,
    url: session.url,
  });
  if (opts?.duplicateOf) {
    listing.blank();
    listing.bullet(
      style.warn(
        `Same Google account already stored as profile "${opts.duplicateOf}"`,
      ),
    );
  }
}
