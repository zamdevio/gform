import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseDocument } from "yaml";
import { stampFormYaml } from "../../config/header.js";
import { loadFormConfig } from "../../config/load.js";
import { ConfigError } from "../../utils/errors.js";
import {
  ensureGformLayout,
  formsLibraryDir,
  getGformHome,
  safeSegment,
} from "../../paths/home.js";
import { assertFormNameAllowed } from "../../shared/forms/names.js";
import { findArtifact, readBatchManifest, readManifest } from "./artifacts.js";
import { ARTIFACT_CONFIG_FILENAME } from "../../shared/constants/index.js";
import { resolveArtifactConfigPath } from "./snapshot.js";

function rewriteYamlName(filePath: string, newName: string): void {
  const raw = readFileSync(filePath, "utf8");
  const doc = parseDocument(raw);
  doc.set("name", newName);
  writeFileSync(filePath, stampFormYaml(String(doc)), "utf8");
}

function stampYamlFile(filePath: string): void {
  const raw = readFileSync(filePath, "utf8");
  writeFileSync(filePath, stampFormYaml(raw), "utf8");
}

function locateConfigYaml(entryPath: string, kind: "batch" | "run"): string | null {
  const direct = resolveArtifactConfigPath(entryPath);
  if (direct) return direct;

  // Child run under a batch: fall back to parent snapshot.
  if (kind === "run") {
    const parent = dirname(entryPath);
    const parentBatch = readBatchManifest(parent);
    if (parentBatch) {
      return resolveArtifactConfigPath(parent);
    }
  }
  return null;
}

/**
 * Restore a form YAML from an artifact `config.yaml` snapshot into the library
 * (or `--out`). Refuses to overwrite without `force`.
 */
export function restoreFormFromArtifact(opts: {
  id: string;
  /** Library basename (and YAML `name:`). Default: form name from snapshot / manifest. */
  saveAs?: string;
  force?: boolean;
  /** Explicit destination path (skips library default). */
  outPath?: string;
  home?: string;
}): {
  name: string;
  path: string;
  artifactId: string;
  existed: boolean;
  sourcePath?: string;
} {
  const home = opts.home ?? getGformHome();
  ensureGformLayout(home);

  const entry = findArtifact(opts.id, home);
  if (!entry) {
    throw new ConfigError(`Artifact not found: ${opts.id}`);
  }

  const configPath = locateConfigYaml(entry.path, entry.kind);
  if (!configPath) {
    throw new ConfigError(
      `No ${ARTIFACT_CONFIG_FILENAME} in artifact ${entry.id} — older runs lack a config snapshot. Re-run the form to capture one.`,
    );
  }

  // Validate before copy.
  const parsed = loadFormConfig(configPath);
  const stem =
    opts.saveAs?.replace(/\.(ya?ml)$/i, "") ??
    parsed.name ??
    entry.form ??
    "restored";
  const name = safeSegment(stem);
  if (!name) throw new ConfigError(`Invalid --save-as name: "${opts.saveAs}"`);
  assertFormNameAllowed(name);

  const dest =
    opts.outPath?.trim() ||
    join(formsLibraryDir(home), `${name}.yaml`);

  const existed = existsSync(dest);
  if (existed && !opts.force) {
    throw new ConfigError(
      `Form already exists: ${dest}\nPass --force to overwrite, or --save-as <name> to write a new file.`,
    );
  }

  mkdirSync(dirname(dest), { recursive: true });
  if (existed && opts.force) rmSync(dest);
  copyFileSync(configPath, dest);

  if (name !== parsed.name) {
    rewriteYamlName(dest, name);
  } else {
    stampYamlFile(dest);
  }
  loadFormConfig(dest);

  const manifest =
    entry.kind === "batch" ? readBatchManifest(entry.path) : readManifest(entry.path);
  const sourcePath =
    (manifest && "config" in manifest ? manifest.config?.sourcePath : undefined) ??
    undefined;

  return {
    name,
    path: dest,
    artifactId: entry.id,
    existed,
    sourcePath,
  };
}

export function artifactHasConfigSnapshot(id: string, home = getGformHome()): boolean {
  const entry = findArtifact(id, home);
  if (!entry) return false;
  return locateConfigYaml(entry.path, entry.kind) != null;
}
