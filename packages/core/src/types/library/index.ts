import type { ArtifactEntry, HistoryRecord } from "../artifacts/index.js";

/** Dry-run payload for `gform clean` scopes. */
export type CleanPreview = {
  home: string;
  artifacts: ArtifactEntry[];
  historyLines: number;
  /** Newest-first sample for listing preview (not full file). */
  historySample: HistoryRecord[];
  authExists: boolean;
  authProfiles: string[];
};
