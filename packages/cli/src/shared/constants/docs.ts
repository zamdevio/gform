/** Public docs site origin — change this when the host/URL moves. */
export const DOCS_SITE_ORIGIN = "https://thegform.pages.dev";

/** Absolute docs URL for a command slug (`run`, `auth-create`). */
export function docsCommandUrl(slug: string): string {
  const clean = slug
    .trim()
    .replace(/^\/+/, "")
    .replace(/\.md$/i, "")
    .replace(/^commands\//i, "")
    .replace(/^docs\//i, "");
  const origin = DOCS_SITE_ORIGIN.replace(/\/$/, "");
  return `${origin}/commands/${clean}`;
}
