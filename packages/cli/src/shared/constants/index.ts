import type { CleanScope } from "../../types/clean/index.js";

export const CLI_NAME = "gform";
export const CLI_MARK = "⚡";
export const CLI_ROOT_TAGLINE = "Portable Google Forms automation";

/** Default list top when neither `-T` nor `-F` is set. */
export const DEFAULT_LIST_TOP = 10;

/** Picker viewport (independent of listing `-T` max; pickers clamp harder). */
export const PICK_PAGE_DEFAULT = 10;
export const PICK_PAGE_MIN = 3;
export const PICK_PAGE_MAX = 15;

/** Ordered clean scopes (excludes `all`). */
export const CLEAN_SCOPES = ["artifacts", "history", "auth"] as const satisfies ReadonlyArray<
  Exclude<CleanScope, "all">
>;

/** Docs / GitHub URL helpers used by CLI — owned by core. */
export {
  DOCS_SITE_ORIGIN,
  docsCommandUrl,
  docsPageUrl,
  formConfigSchemaBlobUrl,
} from "@zamdevio/gform-core";

export { commandSubtitle } from "./subtitles.js";
