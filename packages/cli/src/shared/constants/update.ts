import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Published npm package name for the CLI bin (install hints). */
export const CLI_PACKAGE_NAME = "@zamdevio/gform";

/**
 * Package name used for registry `latest` lookups.
 * Override with `GFORM_UPDATE_PACKAGE=commander` (etc.) to smoke-test the update notice
 * against a published package newer than this CLI.
 */
export function updateRegistryPackageName(): string {
  const raw = process.env.GFORM_UPDATE_PACKAGE?.trim();
  if (raw) return raw;
  return CLI_PACKAGE_NAME;
}

/** npm registry latest endpoint (respects `GFORM_UPDATE_PACKAGE`). */
export function npmRegistryLatestUrl(): string {
  return `https://registry.npmjs.org/${updateRegistryPackageName()}/latest`;
}

export const UPDATE_STATE_SCHEMA_VERSION = 1 as const;

/** Soft-notice throttle (ms). Explicit `version --check` always fetches. */
export const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export const ENV_GFORM_NO_UPDATE_CHECK = "GFORM_NO_UPDATE_CHECK";

function readPackageVersion(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, "../package.json"),
    join(here, "../../../package.json"),
    join(here, "../../../../../package.json"),
  ];
  for (const candidate of candidates) {
    try {
      const pkg = JSON.parse(readFileSync(candidate, "utf8")) as {
        name?: string;
        version?: string;
      };
      if (pkg.version && (pkg.name === "@zamdevio/gform" || pkg.name === "gform-cli")) {
        return pkg.version;
      }
    } catch {
      /* try next */
    }
  }
  return "0.0.0";
}

/** Current CLI semver (from nearest `gform` / `gform-cli` package.json). */
export const CLI_VERSION = readPackageVersion();
