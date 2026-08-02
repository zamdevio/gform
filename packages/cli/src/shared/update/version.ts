import { CLI_PACKAGE_NAME, CLI_VERSION, ENV_GFORM_NO_UPDATE_CHECK, NPM_REGISTRY_LATEST_URL, UPDATE_STATE_SCHEMA_VERSION } from "../constants/update.js";
import { logger } from "../logger/index.js";
import { style } from "../style.js";
import { getCliRunOptions } from "../run-options.js";
import type { LoggerMask } from "../../types/logger/index.js";
import { readUpdateState, resetUpdateState, writeUpdateState } from "./cache.js";
import { fetchLatestPublishedVersion, isPublishedVersionNewer } from "./registry.js";

/** Stay visible under global `-q` / `-s`. */
export const VERSION_OUTPUT_UNGATED: LoggerMask = { quiet: false, silent: false };

const VERSION_UNKNOWN = "—";

function truthyEnv(v: string | undefined): boolean {
  if (v === undefined) return false;
  const x = v.trim().toLowerCase();
  return x === "1" || x === "true" || x === "yes";
}

export function printCurrentVersion(): void {
  const run = getCliRunOptions();
  logger.info(
    `${style.dim("Current CLI:")} ${style.bold(style.ok(CLI_VERSION))}`,
    run,
    VERSION_OUTPUT_UNGATED,
  );
}

function formatLatestLine(latest: string | null): string {
  if (!latest) {
    return `${style.dim("Latest CLI:")} ${style.dim(VERSION_UNKNOWN)}`;
  }
  const value = `${style.dim("Latest CLI:")} ${style.bold(style.ok(latest))}`;
  if (!isPublishedVersionNewer(latest, CLI_VERSION)) {
    return `${value} ${style.dim("(up to date)")}`;
  }
  return value;
}

export function printVersionCheckReport(latest: string | null): void {
  const run = getCliRunOptions();
  if (latest && isPublishedVersionNewer(latest, CLI_VERSION)) {
    logger.notice(
      `Update available: ${CLI_VERSION} → ${latest}`,
      run,
      VERSION_OUTPUT_UNGATED,
    );
  }
  logger.info(
    `${style.dim("Current CLI:")} ${style.bold(style.ok(CLI_VERSION))}`,
    run,
    VERSION_OUTPUT_UNGATED,
  );
  logger.info(formatLatestLine(latest), run, VERSION_OUTPUT_UNGATED);
  if (latest && isPublishedVersionNewer(latest, CLI_VERSION)) {
    logger.info(
      `${style.accent("pnpm")} add -g ${CLI_PACKAGE_NAME}@latest or ${style.accent("npm")} install -g ${CLI_PACKAGE_NAME}@latest`,
      run,
      VERSION_OUTPUT_UNGATED,
    );
  }
}

export async function runVersionCheck(): Promise<void> {
  const run = getCliRunOptions();
  if (truthyEnv(process.env[ENV_GFORM_NO_UPDATE_CHECK])) {
    logger.warn(
      `Update check skipped (${ENV_GFORM_NO_UPDATE_CHECK} is set).`,
      run,
      VERSION_OUTPUT_UNGATED,
    );
    printCurrentVersion();
    return;
  }

  const now = Date.now();
  const prev = readUpdateState();
  const latest = await fetchLatestPublishedVersion();

  if (!latest) {
    writeUpdateState({
      schemaVersion: UPDATE_STATE_SCHEMA_VERSION,
      lastAttemptMs: now,
      lastSuccessMs: prev.lastSuccessMs,
      latestRegistryVersion: prev.latestRegistryVersion,
      lastError: "fetch_failed",
      registryEndpoint: NPM_REGISTRY_LATEST_URL,
      cliVersionWhenRecorded: prev.cliVersionWhenRecorded,
    });
    logger.warn(
      "Could not fetch latest version from the npm registry (offline or unexpected response).",
      run,
      VERSION_OUTPUT_UNGATED,
    );
    printVersionCheckReport(null);
    return;
  }

  writeUpdateState({
    schemaVersion: UPDATE_STATE_SCHEMA_VERSION,
    lastAttemptMs: now,
    lastSuccessMs: now,
    latestRegistryVersion: latest,
    lastError: null,
    registryEndpoint: NPM_REGISTRY_LATEST_URL,
    cliVersionWhenRecorded: CLI_VERSION,
  });
  printVersionCheckReport(latest);
}

export function runVersionReset(): void {
  resetUpdateState();
  logger.info(
    "Cleared cached npm update check. Next check will look up the latest version again.",
  );
}
