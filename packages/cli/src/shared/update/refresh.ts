import {
  CLI_VERSION,
  npmRegistryLatestUrl,
  UPDATE_CHECK_INTERVAL_MS,
  UPDATE_STATE_SCHEMA_VERSION,
} from "../constants/update.js";
import {
  msSinceLastAttempt,
  readUpdateState,
  writeUpdateState,
} from "./cache.js";
import type { UpdateStateFile } from "../../types/update/index.js";
import { fetchLatestPublishedVersion } from "./registry.js";
import { shouldSkipUpdateCheck } from "./skipPolicy.js";

/**
 * If due (24h since last attempt), fetch npm `latest` and refresh state. Swallows errors.
 * Skipped when `GFORM_NO_UPDATE_CHECK`, CI, or `--json`.
 */
export async function ensureUpdateCacheRefreshed(opts: {
  jsonOutput: boolean;
  force?: boolean;
}): Promise<void> {
  if (opts.jsonOutput) return;
  if (shouldSkipUpdateCheck()) return;

  const endpoint = npmRegistryLatestUrl();
  const now = Date.now();
  const cache = readUpdateState(endpoint);
  if (!opts.force && msSinceLastAttempt(cache, now) < UPDATE_CHECK_INTERVAL_MS) {
    return;
  }

  let latest: string | null = null;
  try {
    latest = await fetchLatestPublishedVersion();
  } catch {
    latest = null;
  }

  const next: UpdateStateFile = {
    schemaVersion: UPDATE_STATE_SCHEMA_VERSION,
    lastAttemptMs: now,
    lastSuccessMs: latest !== null ? now : cache.lastSuccessMs,
    latestRegistryVersion: latest !== null ? latest : cache.latestRegistryVersion,
    lastError: latest === null ? "fetch_failed" : null,
    registryEndpoint: endpoint,
    cliVersionWhenRecorded: latest !== null ? CLI_VERSION : cache.cliVersionWhenRecorded,
  };
  try {
    writeUpdateState(next);
  } catch {
    /* ignore disk errors */
  }
}
