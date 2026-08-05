import type { FormConfig, FormOptions, Step } from "../../config/schema.js";

export type { FormConfig, FormOptions, Step };
export type {
  CheckSyncChange,
  CheckSyncDiff,
  CheckSyncResult,
} from "./check-sync.js";

export type LookupOptions = {
  cwd?: string;
  /** CLI --forms-dir (overrides GFORM_FORMS_DIR). */
  formsDir?: string;
};
