import {
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  appendFileSync,
  readFileSync,
} from "node:fs";
import { join, resolve, sep } from "node:path";
import {
  artifactsDir,
  ensureGformLayout,
  getGformHome,
} from "../../paths/home.js";
import { GformError } from "../../utils/errors.js";
import type {
  ArtifactEntry,
  BatchManifest,
  DeleteArtifactResult,
  RunManifest,
} from "../../types/artifacts/index.js";
import { newArtifactId, parseArtifactRef } from "./ids.js";
import {
  entriesFromIndex,
  loadArtifactIndex,
  removeArtifactIndexEntries,
  scanArtifactDir,
  sortArtifactEntries,
  upsertArtifactIndexEntry,
} from "./cache.js";
import { readHistory, rewriteHistory } from "./history.js";
import { snapshotConfigYaml } from "./snapshot.js";
import {
  assessArtifactLiveness,
  formatLivenessBlockMessage,
  getActiveWriteWatch,
  inferTimeoutMsFromArtifact,
} from "./guard.js";

/** Top-level artifact id for a run/batch dir (batch children map to parent id). */
function topLevelArtifactId(dir: string, home: string): string | null {
  const root = resolve(artifactsDir(home));
  const resolved = resolve(dir);
  const prefix = root.endsWith(sep) ? root : root + sep;
  if (resolved !== root && !resolved.startsWith(prefix)) return null;
  const rel = resolved.slice(prefix.length);
  const top = rel.split(/[/\\]/)[0];
  return top || null;
}

export function createBatchDir(opts: {
  form: string;
  policy?: string;
  /** Absolute path to the form YAML to snapshot into the batch dir. */
  configPath?: string;
  home?: string;
}): { batchId: string; batchDir: string } {
  const home = opts.home ?? getGformHome();
  ensureGformLayout(home);
  const batchId = newArtifactId(home);
  const batchDir = join(artifactsDir(home), batchId);
  mkdirSync(batchDir, { recursive: true });
  if (opts.configPath) {
    snapshotConfigYaml({ artifactDir: batchDir, sourcePath: opts.configPath });
  }
  return { batchId, batchDir };
}

export function createRunDir(opts: {
  form: string;
  policy?: string;
  batchDir?: string;
  runIndex?: number;
  /** Absolute path to the form YAML (solo runs only — batch parent holds the snapshot). */
  configPath?: string;
  home?: string;
}): { runId: string; runDir: string; screenshotsDir: string; logPath: string } {
  const home = opts.home ?? getGformHome();
  ensureGformLayout(home);

  let runDir: string;
  let runId: string;

  if (opts.batchDir) {
    const idx = String(opts.runIndex ?? 1).padStart(2, "0");
    runId = `r${idx}`;
    runDir = join(opts.batchDir, runId);
  } else {
    runId = newArtifactId(home);
    runDir = join(artifactsDir(home), runId);
  }

  mkdirSync(runDir, { recursive: true });
  if (!opts.batchDir && opts.configPath) {
    snapshotConfigYaml({ artifactDir: runDir, sourcePath: opts.configPath });
  }

  const screenshotsDir = join(runDir, "screenshots");
  // Do not mkdir screenshots/ until a PNG is actually written (see ensureScreenshotsDir).
  const logPath = join(runDir, "run.log");
  writeFileSync(logPath, "", "utf8");

  return { runId, runDir, screenshotsDir, logPath };
}

/** Create `screenshots/` under a run dir only when a shot is about to be saved. */
export function ensureScreenshotsDir(runDir: string): string {
  const dir = join(runDir, "screenshots");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function refreshIndexForDir(dir: string, home: string): void {
  const id = topLevelArtifactId(dir, home);
  if (!id) return;
  const scanned = scanArtifactDir(join(artifactsDir(home), id), id);
  if (scanned) upsertArtifactIndexEntry(scanned, home);
}

export function writeManifest(runDir: string, manifest: RunManifest): void {
  const file = join(runDir, "manifest.json");
  const watch = getActiveWriteWatch();
  watch?.warnIfMutated(file, `manifest ${manifest.runId}`);
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  watch?.note(file);
  refreshIndexForDir(runDir, getGformHome());
}

export function writeBatchManifest(batchDir: string, manifest: BatchManifest): void {
  const file = join(batchDir, "batch.json");
  const watch = getActiveWriteWatch();
  watch?.warnIfMutated(file, `batch ${manifest.batchId}`);
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  watch?.note(file);
  refreshIndexForDir(batchDir, getGformHome());
}

export function appendRunLog(logPath: string, line: string): void {
  const watch = getActiveWriteWatch();
  // Append-only + concurrent log lines race warnIfMutated (SIGINT storms).
  // Still note so future size *shrinks* can be noticed if we add that later.
  appendFileSync(logPath, `${line}\n`, "utf8");
  watch?.note(logPath);
}

export function readManifest(runDir: string): RunManifest | null {
  const file = join(runDir, "manifest.json");
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as RunManifest;
  } catch {
    return null;
  }
}

export function readBatchManifest(batchDir: string): BatchManifest | null {
  const file = join(batchDir, "batch.json");
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as BatchManifest;
  } catch {
    return null;
  }
}

/** List top-level artifacts via index cache (verifies / auto-heals). Sorted by startedAt desc. */
export function listArtifactEntries(home = getGformHome()): ArtifactEntry[] {
  const file = loadArtifactIndex(home);
  return sortArtifactEntries(entriesFromIndex(file, home));
}

/**
 * Resolve an artifact by id, unique prefix, or `id/r01` / `id:r01` child path.
 * Throws when the prefix matches multiple top-level ids.
 */
export function findArtifact(
  idOrPrefix: string,
  home = getGformHome(),
): ArtifactEntry | null {
  const { id: topRaw, child } = parseArtifactRef(idOrPrefix);
  const entries = listArtifactEntries(home);

  const exact = entries.find((e) => e.id === topRaw);
  let top = exact;
  if (!top) {
    const matches = entries.filter((e) => e.id.startsWith(topRaw));
    if (matches.length > 1) {
      throw new GformError(
        `Ambiguous artifact id "${topRaw}": ${matches.map((m) => m.id).join(", ")}`,
      );
    }
    top = matches[0] ?? null;
  }
  if (!top) return null;

  if (!child) return top;

  if (top.kind !== "batch") {
    throw new GformError(
      `Artifact ${top.id} is not a batch — cannot resolve child ${child}`,
    );
  }
  const childDir = join(top.path, child);
  if (!existsSync(childDir)) {
    throw new GformError(`Batch child not found: ${top.id}/${child}`);
  }
  const manifest = readManifest(childDir);
  const eff = manifest?.effective ?? {};
  return {
    id: `${top.id}/${child}`,
    kind: "run",
    path: childDir,
    form: manifest?.form ?? top.form,
    policy: manifest?.policy ?? top.policy,
    status: manifest?.status,
    submit: manifest?.submit?.outcome,
    reason: manifest?.reason,
    message: manifest?.message,
    startedAt: manifest?.startedAt,
    finishedAt: manifest?.finishedAt,
    durationMs: manifest?.durationMs,
    headed: typeof eff.headed === "boolean" ? eff.headed : undefined,
    auth: typeof eff.auth === "boolean" ? eff.auth : undefined,
    variantMode: typeof eff.variantMode === "string" ? eff.variantMode : undefined,
    runIndex: manifest?.runIndex,
    totalRuns: manifest?.totalRuns,
    hasConfig: Boolean(manifest?.config) || top.hasConfig,
    mtimeMs: top.mtimeMs,
  };
}

export function clearArtifacts(opts: {
  home?: string;
  olderThanMs?: number;
  dryRun?: boolean;
  /** Delete stale-running / live artifacts anyway. */
  force?: boolean;
}): { removed: string[]; kept: string[]; skippedLive: string[] } {
  const home = opts.home ?? getGformHome();
  const entries = listArtifactEntries(home);
  const removed: string[] = [];
  const kept: string[] = [];
  const skippedLive: string[] = [];
  const now = Date.now();

  for (const entry of entries) {
    const old =
      opts.olderThanMs != null ? now - entry.mtimeMs > opts.olderThanMs : true;
    if (!old) {
      kept.push(entry.id);
      continue;
    }
    const live = assessArtifactLiveness(entry, {
      timeoutMs: inferTimeoutMsFromArtifact(entry),
      now,
    });
    if (live.state === "live" || (live.state === "stale" && !opts.force)) {
      skippedLive.push(entry.id);
      kept.push(entry.id);
      continue;
    }
    removed.push(entry.id);
    if (!opts.dryRun) {
      rmSync(entry.path, { recursive: true, force: true });
    }
  }
  if (!opts.dryRun && removed.length) {
    removeArtifactIndexEntries(removed, home);
  }
  return { removed, kept, skippedLive };
}

/**
 * Remove one top-level run/batch artifact dir, prune `artifacts/index.json`,
 * and drop matching `history.jsonl` rows (unique / `--once` / `-sd` forget this run).
 * Child refs (`id/r01`) are rejected — delete the parent batch instead.
 * Live runs are blocked unless `force` (stale-running also needs force).
 */
export function deleteArtifact(
  idOrPrefix: string,
  opts?: { home?: string; force?: boolean },
): DeleteArtifactResult {
  const home = opts?.home ?? getGformHome();
  const { child } = parseArtifactRef(idOrPrefix);
  if (child) {
    throw new GformError(
      `Cannot delete batch child "${idOrPrefix}" — delete the parent batch id instead (removes all children).`,
    );
  }

  const entry = findArtifact(idOrPrefix, home);
  if (!entry) {
    throw new GformError(`Artifact not found: ${idOrPrefix}`);
  }
  if (entry.id.includes("/")) {
    throw new GformError(
      `Cannot delete batch child "${entry.id}" — delete the parent batch id instead.`,
    );
  }

  const live = assessArtifactLiveness(entry, {
    timeoutMs: inferTimeoutMsFromArtifact(entry),
  });
  if (
    (live.state === "live" || live.state === "stale") &&
    !opts?.force
  ) {
    throw new GformError(formatLivenessBlockMessage(live, entry.id));
  }

  const childRunIds = new Set<string>();
  if (entry.kind === "batch") {
    const batch = readBatchManifest(entry.path);
    for (const c of batch?.children ?? []) {
      if (c.runId) childRunIds.add(c.runId);
    }
  }

  const before = readHistory(home);
  const kept = before.filter((row) => {
    if (row.batchId === entry.id) return false;
    if (row.runId === entry.id) return false;
    if (childRunIds.has(row.runId ?? "")) return false;
    if (row.artifactDir) {
      const dir = resolve(row.artifactDir);
      const root = resolve(entry.path);
      if (dir === root || dir.startsWith(root + sep)) return false;
    }
    return true;
  });
  const historyRemoved = before.length - kept.length;

  rmSync(entry.path, { recursive: true, force: true });
  removeArtifactIndexEntries([entry.id], home);
  if (historyRemoved > 0) {
    rewriteHistory(kept, home);
  }

  return {
    id: entry.id,
    kind: entry.kind,
    path: entry.path,
    historyRemoved,
  };
}
