import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Published npm package name for the CLI bin. */
export const CLI_PACKAGE_NAME = "gform";

/** npm registry latest endpoint for {@link CLI_PACKAGE_NAME}. */
export const NPM_REGISTRY_LATEST_URL = `https://registry.npmjs.org/${CLI_PACKAGE_NAME}/latest`;

export const UPDATE_STATE_SCHEMA_VERSION = 1 as const;

export const ENV_GFORM_NO_UPDATE_CHECK = "GFORM_NO_UPDATE_CHECK";

function readPackageVersion(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, "../package.json"), // bundled dist/cli.js → repo root
    join(here, "../../../package.json"), // gform-cli package.json
    join(here, "../../../../../package.json"), // src → monorepo root
  ];
  for (const candidate of candidates) {
    try {
      const pkg = JSON.parse(readFileSync(candidate, "utf8")) as {
        name?: string;
        version?: string;
      };
      if (pkg.version && (pkg.name === "gform" || pkg.name === "gform-cli")) {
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
