import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * TypeScript package roots checked for import cycles / orphans / leaves.
 * Note: do not pass `--ts-config` — madge@8 breaks on TypeScript 7's API
 * (`ts.sys.readFile` undefined). Extension scan is enough for our ESM layout.
 */
export const MADGE_SCAN_ROOTS = [
  "packages/core/src",
  "packages/cli/bin",
  "packages/cli/src",
];

const mode = process.argv[2];
if (mode !== "circular" && mode !== "orphans" && mode !== "leaves") {
  console.error("Usage: node scripts/madge/run.mjs <circular|orphans|leaves>");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const madgeCli = require.resolve("madge/bin/cli.js");
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const args = [madgeCli, `--${mode}`, "--extensions", "ts", ...MADGE_SCAN_ROOTS];

const result = spawnSync(process.execPath, args, { stdio: "inherit", cwd: repoRoot });
process.exit(result.status ?? 1);
