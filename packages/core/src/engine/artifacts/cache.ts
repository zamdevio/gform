import {
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { artifactsDir, ensureGformLayout, getGformHome } from "../../paths/home.js";
import { localIso } from "../../utils/time.js";
import type {
  ArtifactEntry,
  ArtifactIndexEntry,
  ArtifactIndexFile,
  BatchManifest,
  RunManifest,
} from "../../types/artifacts/index.js";
import {
  ARTIFACT_CONFIG_FILENAME,
  ARTIFACT_INDEX_FILENAME,
  ARTIFACT_INDEX_VERSION,
} from "../../shared/constants/index.js";
import { homogeneousChildReason } from "./guard.js";

export function artifactIndexPath(home = getGformHome()): string {
  return join(artifactsDir(home), ARTIFACT_INDEX_FILENAME);
}

function manifestPathForDir(dir: string, kind: "batch" | "run"): string {
  return join(dir, kind === "batch" ? "batch.json" : "manifest.json");
}

function readJsonFile<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

function batchStatus(batch: BatchManifest): string {
  return (
    batch.status ??
    (batch.finishedAt
      ? (batch.summary?.cancelled ?? 0) > 0
        ? "cancelled"
        : "finished"
      : "running")
  );
}

/** Build a list entry by reading manifests on disk (source of truth). */
export function scanArtifactDir(
  path: string,
  id: string,
): ArtifactEntry | null {
  if (!existsSync(path) || !statSync(path).isDirectory()) return null;

  const batchFile = join(path, "batch.json");
  if (existsSync(batchFile)) {
    const batch = readJsonFile<BatchManifest>(batchFile);
    if (!batch) return null;
    const st = statSync(path);
    const mSt = statSync(batchFile);
    const homo = homogeneousChildReason(batch);
    return {
      id,
      kind: "batch",
      path,
      form: batch.form,
      policy: batch.policy,
      status: batchStatus(batch),
      reason: homo.reason,
      message: homo.message,
      summary: batch.summary,
      startedAt: batch.startedAt,
      finishedAt: batch.finishedAt,
      repeat: batch.repeat,
      concurrency: batch.concurrency,
      hasConfig: Boolean(batch.config) || existsSync(join(path, ARTIFACT_CONFIG_FILENAME)),
      mtimeMs: st.mtimeMs,
      manifestMtimeMs: mSt.mtimeMs,
    };
  }

  const manifestFile = join(path, "manifest.json");
  if (!existsSync(manifestFile)) return null;
  const manifest = readJsonFile<RunManifest>(manifestFile);
  if (!manifest) return null;
  const eff = manifest.effective ?? {};
  const st = statSync(path);
  const mSt = statSync(manifestFile);
  return {
    id,
    kind: "run",
    path,
    form: manifest.form,
    policy: manifest.policy,
    status: manifest.status,
    submit: manifest.submit?.outcome,
    reason: manifest.reason,
    message: manifest.message,
    startedAt: manifest.startedAt,
    finishedAt: manifest.finishedAt,
    durationMs: manifest.durationMs,
    headed: typeof eff.headed === "boolean" ? eff.headed : undefined,
    auth: typeof eff.auth === "boolean" ? eff.auth : undefined,
    variantMode: typeof eff.variantMode === "string" ? eff.variantMode : undefined,
    runIndex: manifest.runIndex,
    totalRuns: manifest.totalRuns,
    hasConfig: Boolean(manifest.config) || existsSync(join(path, ARTIFACT_CONFIG_FILENAME)),
    mtimeMs: st.mtimeMs,
    manifestMtimeMs: mSt.mtimeMs,
  };
}

function entryToIndex(entry: ArtifactEntry): ArtifactIndexEntry {
  return {
    kind: entry.kind,
    form: entry.form,
    policy: entry.policy,
    status: entry.status,
    submit: entry.submit,
    reason: entry.reason,
    message: entry.message,
    summary: entry.summary,
    startedAt: entry.startedAt,
    finishedAt: entry.finishedAt,
    durationMs: entry.durationMs,
    headed: entry.headed,
    auth: entry.auth,
    variantMode: entry.variantMode,
    repeat: entry.repeat,
    concurrency: entry.concurrency,
    runIndex: entry.runIndex,
    totalRuns: entry.totalRuns,
    hasConfig: entry.hasConfig,
    dirMtimeMs: entry.mtimeMs,
    manifestMtimeMs: entry.manifestMtimeMs ?? entry.mtimeMs,
  };
}

function indexToEntry(
  id: string,
  row: ArtifactIndexEntry,
  home: string,
): ArtifactEntry {
  return {
    id,
    kind: row.kind,
    path: join(artifactsDir(home), id),
    form: row.form,
    policy: row.policy,
    status: row.status,
    submit: row.submit,
    reason: row.reason,
    message: row.message,
    summary: row.summary,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    durationMs: row.durationMs,
    headed: row.headed,
    auth: row.auth,
    variantMode: row.variantMode,
    repeat: row.repeat,
    concurrency: row.concurrency,
    runIndex: row.runIndex,
    totalRuns: row.totalRuns,
    hasConfig: row.hasConfig,
    mtimeMs: row.dirMtimeMs,
    manifestMtimeMs: row.manifestMtimeMs,
  };
}

function listTopLevelArtifactDirs(home: string): string[] {
  const root = artifactsDir(home);
  if (!existsSync(root)) return [];
  return readdirSync(root).filter((name) => {
    if (name === ARTIFACT_INDEX_FILENAME || name.endsWith(".tmp")) return false;
    const path = join(root, name);
    try {
      return statSync(path).isDirectory();
    } catch {
      return false;
    }
  });
}

/** Full rebuild from filesystem — source of truth scan. */
export function rebuildArtifactIndex(home = getGformHome()): ArtifactIndexFile {
  ensureGformLayout(home);
  const entries: Record<string, ArtifactIndexEntry> = {};
  for (const id of listTopLevelArtifactDirs(home)) {
    const scanned = scanArtifactDir(join(artifactsDir(home), id), id);
    if (scanned) entries[id] = entryToIndex(scanned);
  }
  const file: ArtifactIndexFile = {
    version: ARTIFACT_INDEX_VERSION,
    updatedAt: localIso(),
    entries,
  };
  writeArtifactIndex(file, home);
  return file;
}

export function writeArtifactIndex(
  file: ArtifactIndexFile,
  home = getGformHome(),
): void {
  ensureGformLayout(home);
  const path = artifactIndexPath(home);
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(file, null, 2)}\n`, "utf8");
  renameSync(tmp, path);
}

export function readArtifactIndex(home = getGformHome()): ArtifactIndexFile | null {
  const raw = readJsonFile<ArtifactIndexFile>(artifactIndexPath(home));
  if (!raw || raw.version !== ARTIFACT_INDEX_VERSION || typeof raw.entries !== "object") {
    return null;
  }
  return raw;
}

function indexFresh(file: ArtifactIndexFile, home: string): boolean {
  const dirs = new Set(listTopLevelArtifactDirs(home));
  const keys = new Set(Object.keys(file.entries));
  if (dirs.size !== keys.size) return false;
  for (const id of dirs) {
    if (!keys.has(id)) return false;
    const row = file.entries[id]!;
    const path = join(artifactsDir(home), id);
    const manifestFile = manifestPathForDir(path, row.kind);
    if (!existsSync(path) || !existsSync(manifestFile)) return false;
    try {
      const dirM = statSync(path).mtimeMs;
      const manM = statSync(manifestFile).mtimeMs;
      if (dirM !== row.dirMtimeMs || manM !== row.manifestMtimeMs) return false;
    } catch {
      return false;
    }
  }
  return true;
}

/** Load index; rebuild when missing, corrupt, or out of sync with dirs/mtimes. */
export function loadArtifactIndex(home = getGformHome()): ArtifactIndexFile {
  ensureGformLayout(home);
  const existing = readArtifactIndex(home);
  if (existing && indexFresh(existing, home)) return existing;
  return rebuildArtifactIndex(home);
}

/** Write-through upsert after create/finish (then list/show still verify). */
export function upsertArtifactIndexEntry(
  entry: ArtifactEntry,
  home = getGformHome(),
): void {
  ensureGformLayout(home);
  const file = readArtifactIndex(home) ?? {
    version: ARTIFACT_INDEX_VERSION,
    updatedAt: localIso(),
    entries: {},
  };
  file.entries[entry.id] = entryToIndex(entry);
  file.updatedAt = localIso();
  writeArtifactIndex(file, home);
}

export function removeArtifactIndexEntries(
  ids: string[],
  home = getGformHome(),
): void {
  const file = readArtifactIndex(home);
  if (!file) return;
  for (const id of ids) delete file.entries[id];
  file.updatedAt = localIso();
  writeArtifactIndex(file, home);
}

export function entriesFromIndex(
  file: ArtifactIndexFile,
  home = getGformHome(),
): ArtifactEntry[] {
  return Object.entries(file.entries).map(([id, row]) => indexToEntry(id, row, home));
}

export function sortArtifactEntries(entries: ArtifactEntry[]): ArtifactEntry[] {
  return [...entries].sort((a, b) => {
    const as = a.startedAt ?? "";
    const bs = b.startedAt ?? "";
    if (as && bs && as !== bs) return bs.localeCompare(as);
    if (as && !bs) return -1;
    if (!as && bs) return 1;
    return b.mtimeMs - a.mtimeMs;
  });
}
