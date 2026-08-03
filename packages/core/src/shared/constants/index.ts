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
} from "./forms.js";

export { MAX_RUN_CONCURRENCY } from "./run.js";

export {
  FORM_QUESTION_TYPES,
  FORM_NON_ANSWERABLE_TYPES,
  COLLECT_EMAIL_MODE,
} from "./form-types.js";
