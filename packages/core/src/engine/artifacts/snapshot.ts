import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import type { ArtifactConfigRef } from "../../types/artifacts/index.js";
import { ARTIFACT_CONFIG_FILENAME } from "../../shared/constants/index.js";

function sha256File(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/** Copy source YAML bytes into the artifact dir; return manifest config ref. */
export function snapshotConfigYaml(opts: {
  artifactDir: string;
  sourcePath: string;
}): ArtifactConfigRef | null {
  if (!existsSync(opts.sourcePath)) return null;
  const dest = join(opts.artifactDir, ARTIFACT_CONFIG_FILENAME);
  copyFileSync(opts.sourcePath, dest);
  return {
    path: ARTIFACT_CONFIG_FILENAME,
    sourcePath: opts.sourcePath,
    sha256: sha256File(dest),
  };
}

/** Build a config ref from an existing `config.yaml` (no copy). */
export function configRefFromDir(
  artifactDir: string,
  sourcePath?: string,
): ArtifactConfigRef | undefined {
  const dest = join(artifactDir, ARTIFACT_CONFIG_FILENAME);
  if (!existsSync(dest)) return undefined;
  return {
    path: ARTIFACT_CONFIG_FILENAME,
    sourcePath,
    sha256: sha256File(dest),
  };
}

/** Resolve config.yaml for a run/batch dir. */
export function resolveArtifactConfigPath(artifactDir: string): string | null {
  const direct = join(artifactDir, ARTIFACT_CONFIG_FILENAME);
  if (existsSync(direct)) return direct;
  return null;
}
