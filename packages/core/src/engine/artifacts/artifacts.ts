import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  appendFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  artifactsDir,
  ensureGformLayout,
  getGformHome,
  safeSegment,
  stampId,
} from "../../paths/home.js";
import type {
  ArtifactEntry,
  BatchManifest,
  RunManifest,
} from "../../types/artifacts/index.js";

export function createBatchDir(opts: {
  form: string;
  policy?: string;
  home?: string;
}): { batchId: string; batchDir: string } {
  const home = opts.home ?? getGformHome();
  ensureGformLayout(home);
  const policyPart = opts.policy ? safeSegment(opts.policy) : "run";
  const batchId = stampId(`batch_${policyPart}_${safeSegment(opts.form)}`);
  const batchDir = join(artifactsDir(home), batchId);
  mkdirSync(batchDir, { recursive: true });
  return { batchId, batchDir };
}

export function createRunDir(opts: {
  form: string;
  policy?: string;
  batchDir?: string;
  runIndex?: number;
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
    const policyPart = opts.policy ? safeSegment(opts.policy) : "run";
    runId = stampId(`${policyPart}_${safeSegment(opts.form)}`);
    runDir = join(artifactsDir(home), runId);
  }

  const screenshotsDir = join(runDir, "screenshots");
  mkdirSync(screenshotsDir, { recursive: true });
  const logPath = join(runDir, "run.log");
  writeFileSync(logPath, "", "utf8");

  return { runId, runDir, screenshotsDir, logPath };
}

export function writeManifest(runDir: string, manifest: RunManifest): void {
  writeFileSync(join(runDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
}

export function writeBatchManifest(batchDir: string, manifest: BatchManifest): void {
  writeFileSync(join(batchDir, "batch.json"), `${JSON.stringify(manifest, null, 2)}\n`);
}

export function appendRunLog(logPath: string, line: string): void {
  appendFileSync(logPath, `${line}\n`, "utf8");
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

export function listArtifactEntries(home = getGformHome()): ArtifactEntry[] {
  ensureGformLayout(home);
  const root = artifactsDir(home);
  if (!existsSync(root)) return [];

  const out: ArtifactEntry[] = [];
  for (const name of readdirSync(root)) {
    const path = join(root, name);
    if (!statSync(path).isDirectory()) continue;
    const batch = readBatchManifest(path);
    if (batch) {
      const status =
        batch.status ??
        (batch.finishedAt
          ? (batch.summary?.cancelled ?? 0) > 0
            ? "cancelled"
            : "finished"
          : "running");
      out.push({
        id: name,
        kind: "batch",
        path,
        form: batch.form,
        policy: batch.policy,
        status,
        startedAt: batch.startedAt,
        repeat: batch.repeat,
        concurrency: batch.concurrency,
        mtimeMs: statSync(path).mtimeMs,
      });
      continue;
    }
    const manifest = readManifest(path);
    const eff = manifest?.effective ?? {};
    out.push({
      id: name,
      kind: "run",
      path,
      form: manifest?.form,
      policy: manifest?.policy,
      status: manifest?.status,
      submit: manifest?.submit?.outcome,
      startedAt: manifest?.startedAt,
      durationMs: manifest?.durationMs,
      headed: typeof eff.headed === "boolean" ? eff.headed : undefined,
      auth: typeof eff.auth === "boolean" ? eff.auth : undefined,
      variantMode:
        typeof eff.variantMode === "string" ? eff.variantMode : undefined,
      runIndex: manifest?.runIndex,
      totalRuns: manifest?.totalRuns,
      mtimeMs: statSync(path).mtimeMs,
    });
  }

  return out.sort((a, b) => b.mtimeMs - a.mtimeMs);
}

export function findArtifact(
  idOrPrefix: string,
  home = getGformHome(),
): ArtifactEntry | null {
  const entries = listArtifactEntries(home);
  const exact = entries.find((e) => e.id === idOrPrefix);
  if (exact) return exact;
  const matches = entries.filter((e) => e.id.startsWith(idOrPrefix));
  return matches.length === 1 ? matches[0]! : matches[0] ?? null;
}

export function clearArtifacts(opts: {
  home?: string;
  olderThanMs?: number;
  dryRun?: boolean;
}): { removed: string[]; kept: string[] } {
  const home = opts.home ?? getGformHome();
  const entries = listArtifactEntries(home);
  const removed: string[] = [];
  const kept: string[] = [];
  const now = Date.now();

  for (const entry of entries) {
    const old =
      opts.olderThanMs != null ? now - entry.mtimeMs > opts.olderThanMs : true;
    if (!old) {
      kept.push(entry.id);
      continue;
    }
    removed.push(entry.id);
    if (!opts.dryRun) {
      rmSync(entry.path, { recursive: true, force: true });
    }
  }
  return { removed, kept };
}
