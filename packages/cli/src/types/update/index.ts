import { UPDATE_STATE_SCHEMA_VERSION } from "../../shared/constants/update.js";

export type UpdateStateFile = {
  schemaVersion: typeof UPDATE_STATE_SCHEMA_VERSION;
  lastAttemptMs: number;
  lastSuccessMs: number | null;
  latestRegistryVersion: string | null;
  lastError: string | null;
  registryEndpoint: string;
  cliVersionWhenRecorded: string | null;
};

export type UpdateNoticeResolution = {
  show: boolean;
  /** Live registry read succeeded for this resolution. */
  registryVerified: boolean;
  latest: string | null;
};
