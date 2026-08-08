import type { BrowserOpenId } from "../../types/system/index.js";

/** Stable string constants — Wave B moves labels / codes here. */
export const GFORM_CORE_API = "gform-core" as const;

/** Ordered `--open` / `browsers default` ids (host discovery + Playwright). */
export const BROWSER_OPEN_IDS = [
  "chrome",
  "brave",
  "msedge",
  "chromium",
  "playwright",
] as const satisfies ReadonlyArray<BrowserOpenId>;

export {
  RESERVED_FORM_NAMES,
  isReservedFormName,
  FORM_QUESTION_TYPES,
  FORM_DERIVED_TYPES,
  FORM_NON_ANSWERABLE_TYPES,
  COLLECT_EMAIL_MODE,
} from "./form.js";

export { FILES_LIBRARY_PREFIX } from "./files.js";

export { MAX_RUN_CONCURRENCY } from "./run.js";

export {
  RUN_REASON_CODES,
  RUN_REASON_META,
  isRunReasonCode,
  resolveRunReason,
} from "./reasons.js";
export type { RunReasonCode, RunReasonMeta, RunReasonTone } from "./reasons.js";

export {
  ARTIFACT_CONFIG_FILENAME,
  ARTIFACT_INDEX_FILENAME,
  ARTIFACT_INDEX_VERSION,
} from "./artifacts.js";

export { DEFAULT_LABELS, GFORM_BUTTON_JSNAME } from "./locale.js";

export { CHROME_SETUP_DEB, CHROME_DEB_URL, CHROME_DEB_PATH } from "./browsers.js";

export { DOCS_SITE_ORIGIN, docsCommandUrl, docsPageUrl } from "./docs.js";
export {
  FORM_CONFIG_SCHEMA_REPO_PATH,
  GITHUB_DEFAULT_BRANCH,
  GITHUB_REPO_ORIGIN,
  formConfigSchemaBlobUrl,
  githubBlobUrl,
} from "./github.js";
