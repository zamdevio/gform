import type { ArtifactContentEntry } from "../content/index.js";

export type { ArtifactContentEntry };

export type RunStatus =
  | "success"
  | "failed"
  | "skipped"
  | "running"
  | "cancelled";

/** Pointer to the frozen source YAML copied into the artifact dir. */
export type ArtifactConfigRef = {
  /** Relative filename inside the artifact dir (always `config.yaml`). */
  path: string;
  /** Absolute path of the YAML that was snapshotted at run start. */
  sourcePath?: string;
  sha256?: string;
};

export type BatchChildRef = {
  runId: string;
  dir: string;
  status: string;
  /** Stable reason code when known. */
  reason?: string;
  /** Frozen human line for list/show. */
  message?: string;
};

export type RunManifest = {
  runId: string;
  batchId?: string;
  form: string;
  url?: string;
  policy?: string;
  status: RunStatus;
  fingerprint?: string;
  runIndex?: number;
  totalRuns?: number;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  error?: string;
  /** Stable reason code (`once`, `unique-field`, `ok`, …). */
  reason?: string;
  /** Frozen human message paired with {@link reason}. */
  message?: string;
  submit?: {
    outcome: string;
    url?: string;
    evidence?: string;
    at?: string;
  };
  /** Resolved answerable steps (after pools). */
  answers?: Array<{
    action: string;
    question?: string;
    value?: string;
    values?: string[];
  }>;
  /** Signature of options.unique.fields values (for history collision checks). */
  uniqueSignature?: string;
  effective?: Record<string, unknown>;
  /** Files resolved/copied for `file` steps (`content/` under the artifact). */
  content?: ArtifactContentEntry[];
  /** Frozen source form YAML snapshot (when available). */
  config?: ArtifactConfigRef;
  paths?: {
    dir: string;
    log: string;
    screenshots: string;
    pwTrace?: string;
  };
};

export type BatchManifest = {
  batchId: string;
  form: string;
  policy?: string;
  /** Set when batch ends; `cancelled` when stopped by signal. */
  status?: "finished" | "cancelled" | "running";
  startedAt: string;
  finishedAt?: string;
  repeat: number;
  concurrency: number;
  children: BatchChildRef[];
  summary?: {
    success: number;
    failed: number;
    skipped: number;
    cancelled?: number;
  };
  /** Frozen source form YAML snapshot (when available). */
  config?: ArtifactConfigRef;
};

export type ArtifactEntry = {
  id: string;
  kind: "batch" | "run";
  path: string;
  form?: string;
  policy?: string;
  status?: string;
  submit?: string;
  /** Solo run reason, or homogeneous batch-child reason. */
  reason?: string;
  /** Solo run message, or homogeneous batch-child message. */
  message?: string;
  /** Batch summary counts (list rollup). */
  summary?: {
    success: number;
    failed: number;
    skipped: number;
    cancelled?: number;
  };
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
  headed?: boolean;
  auth?: boolean;
  variantMode?: string;
  repeat?: number;
  concurrency?: number;
  runIndex?: number;
  totalRuns?: number;
  hasConfig?: boolean;
  /** Dir mtime — used for clean --older-than and index verify. */
  mtimeMs: number;
  /** Manifest/batch.json mtime for index freshness checks. */
  manifestMtimeMs?: number;
};

/** Cached row in `$GFORM_HOME/artifacts/index.json` (not source of truth). */
export type ArtifactIndexEntry = {
  kind: "batch" | "run";
  form?: string;
  policy?: string;
  status?: string;
  submit?: string;
  reason?: string;
  message?: string;
  summary?: {
    success: number;
    failed: number;
    skipped: number;
    cancelled?: number;
  };
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
  headed?: boolean;
  auth?: boolean;
  variantMode?: string;
  repeat?: number;
  concurrency?: number;
  runIndex?: number;
  totalRuns?: number;
  hasConfig?: boolean;
  dirMtimeMs: number;
  manifestMtimeMs: number;
};

export type ArtifactIndexFile = {
  version: 1;
  updatedAt: string;
  entries: Record<string, ArtifactIndexEntry>;
};

export type HistoryRecord = {
  ts: string;
  form: string;
  fingerprint: string;
  status: "success" | "failed" | "skipped";
  runIndex?: number;
  totalRuns?: number;
  reason?: string;
  message?: string;
  policy?: string;
  batchId?: string;
  runId?: string;
  artifactDir?: string;
  submit?: string;
};

export type ResolvedAnswer = NonNullable<RunManifest["answers"]>[number];

/** Result of deleting one top-level artifact (+ history prune). */
export type DeleteArtifactResult = {
  id: string;
  kind: "batch" | "run";
  path: string;
  /** History rows dropped because they pointed at this artifact (or its batch children). */
  historyRemoved: number;
};

/** Liveness estimate for protect / clean / delete. */
export type ArtifactLiveness = {
  state: "idle" | "live" | "stale";
  /** 0–1 chance the job is still running. */
  confidence: number;
  detail: string;
};
