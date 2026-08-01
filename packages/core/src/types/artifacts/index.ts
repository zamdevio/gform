export type RunStatus =
  | "success"
  | "failed"
  | "skipped"
  | "running"
  | "cancelled";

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
  reason?: string;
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
  children: Array<{ runId: string; dir: string; status: string }>;
  summary?: {
    success: number;
    failed: number;
    skipped: number;
    cancelled?: number;
  };
};

export type ArtifactEntry = {
  id: string;
  kind: "batch" | "run";
  path: string;
  form?: string;
  policy?: string;
  status?: string;
  submit?: string;
  startedAt?: string;
  durationMs?: number;
  headed?: boolean;
  auth?: boolean;
  variantMode?: string;
  repeat?: number;
  concurrency?: number;
  runIndex?: number;
  totalRuns?: number;
  mtimeMs: number;
};

export type HistoryRecord = {
  ts: string;
  form: string;
  fingerprint: string;
  status: "success" | "failed" | "skipped";
  runIndex?: number;
  totalRuns?: number;
  reason?: string;
  policy?: string;
  batchId?: string;
  runId?: string;
  artifactDir?: string;
  submit?: string;
};

export type ResolvedAnswer = NonNullable<RunManifest["answers"]>[number];
