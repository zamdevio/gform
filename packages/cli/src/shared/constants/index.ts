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

export {
  POSITIONAL_COMMAND_ALIASES,
  GROUP_SUBCOMMAND_ALIASES,
  GROUP_COMMANDS,
  GLOBAL_BOOL_FLAG_ALIASES,
  GLOBAL_VALUE_FLAG_ALIASES,
  COMMAND_FLAG_ALIASES,
  VALUE_FLAG_LONGS,
  VALUE_FLAG_SHORTS,
} from "./argv.js";

export { artifactKindLabel } from "./artifacts.js";

export {
  CLI_PACKAGE_NAME,
  CLI_VERSION,
  UPDATE_STATE_SCHEMA_VERSION,
  UPDATE_CHECK_INTERVAL_MS,
  ENV_GFORM_NO_UPDATE_CHECK,
  npmRegistryLatestUrl,
} from "./update.js";
