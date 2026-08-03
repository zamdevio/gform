import type { CleanScope } from "../../types/clean/index.js";

export const CLI_NAME = "gform";
export const CLI_MARK = "⚡";
export const CLI_ROOT_TAGLINE = "Portable Google Forms automation";

/** Default list top when neither `-T` nor `-F` is set. */
export const DEFAULT_LIST_TOP = 10;

/** Ordered clean scopes (excludes `all`). */
export const CLEAN_SCOPES = ["artifacts", "history", "auth"] as const satisfies ReadonlyArray<
  Exclude<CleanScope, "all">
>;

/** Docs / GitHub URL helpers — owned by core; no CLI shim files. */
export {
  DOCS_SITE_ORIGIN,
  docsCommandUrl,
  docsPageUrl,
  FORM_CONFIG_SCHEMA_REPO_PATH,
  GITHUB_DEFAULT_BRANCH,
  GITHUB_REPO_ORIGIN,
  formConfigSchemaBlobUrl,
  githubBlobUrl,
} from "@zamdevio/gform-core";

export { commandSubtitle } from "./subtitles.js";
