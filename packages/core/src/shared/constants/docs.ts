/** Public docs site origin — change this when the host/URL moves. */
export const DOCS_SITE_ORIGIN = "https://thegform.pages.dev";

function docsOrigin(): string {
  return DOCS_SITE_ORIGIN.replace(/\/$/, "");
}

/** Absolute docs URL for any site path (`agents`, `schema`, `commands/edit`). */
export function docsPageUrl(slug: string): string {
  const clean = slug
    .trim()
    .replace(/^\/+/, "")
    .replace(/\.md$/i, "")
    .replace(/^docs\//i, "");
  return `${docsOrigin()}/${clean}`;
}

/** Absolute docs URL for a command slug (`run`, `auth-create`). */
export function docsCommandUrl(slug: string): string {
  const clean = slug
    .trim()
    .replace(/^\/+/, "")
    .replace(/\.md$/i, "")
    .replace(/^commands\//i, "")
    .replace(/^docs\//i, "");
  return docsPageUrl(`commands/${clean}`);
}
