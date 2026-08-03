import { AsyncLocalStorage } from "node:async_hooks";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type {
  ArtifactEntry,
  ArtifactLiveness,
  BatchManifest,
  RunManifest,
} from "../../types/artifacts/index.js";
import { logger } from "../../utils/logger.js";

type NotedStat = { mtimeMs: number; size: number };

export type ArtifactWriteWatch = {
  /** Record stats after a write we own. */
  note(path: string): void;
  /**
   * Before writing `path`, warn if the file changed since our last note
   * (manual edit / another process).
   */
  warnIfMutated(path: string, label?: string): void;
};

const watchStore = new AsyncLocalStorage<ArtifactWriteWatch>();

function readStat(path: string): NotedStat | null {
  if (!existsSync(path)) return null;
  try {
    const st = statSync(path);
    return { mtimeMs: st.mtimeMs, size: st.size };
  } catch {
    return null;
  }
}

function readJsonFile<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

/** Create a per-run write watch (manifest / log / history mutation awareness). */
export function createArtifactWriteWatch(): ArtifactWriteWatch {
  const noted = new Map<string, NotedStat>();
  return {
    note(path: string): void {
      const st = readStat(path);
      if (st) noted.set(path, st);
    },
    warnIfMutated(path: string, label = path): void {
      const prev = noted.get(path);
      if (!prev) return;
      const cur = readStat(path);
      if (!cur) return;
      if (cur.mtimeMs !== prev.mtimeMs || cur.size !== prev.size) {
        logger.warn(
          `External change detected on ${label} — file was modified outside this gform run (mtime/size drifted). Continuing, but treat artifacts/history as possibly hand-edited.`,
        );
        noted.set(path, cur);
      }
    },
  };
}

/** Run `fn` with an active write watch (nested calls reuse the same watch). */
export async function withArtifactWriteWatch<T>(
  fn: () => Promise<T>,
  watch = createArtifactWriteWatch(),
): Promise<T> {
  const existing = watchStore.getStore();
  if (existing) return fn();
  return watchStore.run(watch, fn);
}

export function getActiveWriteWatch(): ArtifactWriteWatch | undefined {
  return watchStore.getStore();
}

/** Default quiet window when form timeout is unknown (ms). */
export const DEFAULT_RUN_STALE_AFTER_MS = 120_000;

/**
 * Estimate whether an artifact is still being written by a live `gform run`.
 * Uses status=running + manifest/dir mtime vs timeoutMs (form options when known).
 */
export function assessArtifactLiveness(
  entry: ArtifactEntry,
  opts?: { timeoutMs?: number; now?: number },
): ArtifactLiveness {
  const now = opts?.now ?? Date.now();
  const timeoutMs = Math.max(
    15_000,
    opts?.timeoutMs ?? DEFAULT_RUN_STALE_AFTER_MS,
  );
  const graceMs = Math.max(30_000, Math.floor(timeoutMs * 0.25));
  const budget = timeoutMs + graceMs;
  const touchMs = entry.manifestMtimeMs ?? entry.mtimeMs;
  const age = Math.max(0, now - touchMs);

  const running =
    entry.status === "running" ||
    (entry.kind === "batch" && batchHasRunningChild(entry.path));

  if (!running) {
    return { state: "idle", confidence: 0, detail: "not marked running" };
  }

  if (age <= budget) {
    const confidence = Math.min(0.98, Math.max(0.55, 1 - age / (budget * 1.2)));
    const pct = Math.round(confidence * 100);
    return {
      state: "live",
      confidence,
      detail: `status=running · last write ${Math.round(age / 1000)}s ago (~${pct}% likely still active; wait for it to finish)`,
    };
  }

  const confidence = Math.min(0.35, Math.max(0.05, budget / (age + budget)));
  return {
    state: "stale",
    confidence,
    detail: `status=running but quiet for ${Math.round(age / 1000)}s (past timeout budget) — may be orphaned`,
  };
}

function batchHasRunningChild(batchDir: string): boolean {
  const batch = readJsonFile<BatchManifest>(join(batchDir, "batch.json"));
  if (!batch) return false;
  if (batch.status === "running") return true;
  for (const child of batch.children) {
    if (child.status === "running") return true;
    const man = readJsonFile<RunManifest>(join(child.dir, "manifest.json"));
    if (man?.status === "running") return true;
  }
  return false;
}

/** Homogeneous child reason/message when every non-empty reason matches. */
export function homogeneousChildReason(batch: BatchManifest): {
  reason?: string;
  message?: string;
} {
  const codes = batch.children
    .map((c) => c.reason?.trim())
    .filter((r): r is string => Boolean(r));
  if (!codes.length) return {};
  const first = codes[0]!;
  if (!codes.every((c) => c === first)) return {};
  const withMsg = batch.children.find((c) => c.reason === first && c.message);
  return { reason: first, message: withMsg?.message };
}

export function formatLivenessBlockMessage(live: ArtifactLiveness, id: string): string {
  const pct = Math.round(live.confidence * 100);
  if (live.state === "live") {
    return `Artifact ${id} looks live (~${pct}%): ${live.detail}. Wait for the run to finish, or pass --force if you are sure.`;
  }
  return `Artifact ${id} is stale-running (~${pct}%): ${live.detail}. Pass --force to delete/clean anyway.`;
}

/** Resolve timeoutMs from a solo/batch artifact when possible. */
export function inferTimeoutMsFromArtifact(entry: ArtifactEntry): number | undefined {
  if (entry.kind === "run") {
    const man = readJsonFile<RunManifest>(join(entry.path, "manifest.json"));
    const t = man?.effective?.timeoutMs;
    return typeof t === "number" && t > 0 ? t : undefined;
  }
  const batch = readJsonFile<BatchManifest>(join(entry.path, "batch.json"));
  const child = batch?.children[0];
  if (!child) return undefined;
  const man = readJsonFile<RunManifest>(join(child.dir, "manifest.json"));
  const t = man?.effective?.timeoutMs;
  return typeof t === "number" && t > 0 ? t : undefined;
}
