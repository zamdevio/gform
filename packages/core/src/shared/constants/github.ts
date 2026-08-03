/** Public GitHub repo for zamdevio/gform — change if the remote moves. */
export const GITHUB_REPO_ORIGIN = "https://github.com/zamdevio/gform";

/** Default branch used for blob / tree links. */
export const GITHUB_DEFAULT_BRANCH = "main";

/** Repo-relative path to the Zod form config schema (blob links + agent handoff). */
export const FORM_CONFIG_SCHEMA_REPO_PATH =
  "packages/core/src/config/schema.ts" as const;

/**
 * Absolute GitHub blob URL for a path inside the repo
 * (`packages/core/src/config/schema.ts` → `…/blob/main/packages/…`).
 */
export function githubBlobUrl(
  repoPath: string,
  branch: string = GITHUB_DEFAULT_BRANCH,
): string {
  const clean = repoPath.trim().replace(/^\/+/, "");
  const origin = GITHUB_REPO_ORIGIN.replace(/\/$/, "");
  return `${origin}/blob/${branch}/${clean}`;
}

/** Blob URL for the Zod form config schema. */
export function formConfigSchemaBlobUrl(
  branch: string = GITHUB_DEFAULT_BRANCH,
): string {
  return githubBlobUrl(FORM_CONFIG_SCHEMA_REPO_PATH, branch);
}
