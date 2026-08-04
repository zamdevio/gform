import type { FormOptions } from "../config/index.js";
import type { RunManifest } from "../artifacts/index.js";

import type { ArtifactContentEntry } from "../content/index.js";

export type VariantMode = "rotate" | "random" | "zip";

export type RunOverrides = {
  headed?: boolean;
  keepOpen?: boolean;
  auth?: boolean;
  /** Profile name; omit → active profile when `auth` is set. */
  authProfile?: string;
  strict?: boolean;
  /** Soft-wall human assist (captcha/login/validation). Default: TTY. */
  assist?: boolean;
  skipInspect?: boolean;
  runIndex?: number;
  totalRuns?: number;
  trace?: boolean;
  pwTrace?: boolean;
  debug?: boolean;
  policy?: string;
  batchDir?: string;
  batchId?: string;
  /** Absolute path to the form YAML — snapshotted into the artifact as `config.yaml`. */
  configPath?: string;
};

export type BatchOverrides = RunOverrides & {
  repeat?: number;
  delay?: string;
  once?: boolean;
  skipDuplicates?: boolean;
  concurrency?: number;
  continueOnError?: boolean;
  variantMode?: VariantMode;
};

/** Where a resolved batch setting came from (CLI → policy → form → default). */
export type RunSettingSource =
  | "--headed"
  | "--repeat"
  | "--concurrency"
  | `policy ${string}`
  | "form.yaml"
  | "default";

export type BatchProvenance = {
  headed: RunSettingSource;
  repeat: RunSettingSource;
  concurrency: RunSettingSource;
};

export type ResolvedBatchOverrides = {
  overrides: BatchOverrides;
  sources: BatchProvenance;
};

export type RunResult = {
  ok: boolean;
  skipped?: boolean;
  /** True when cancelled by SIGINT/SIGTERM or closed browser mid-run. */
  aborted?: boolean;
  reason?: string;
  error?: unknown;
  runId?: string;
  runDir?: string;
  fingerprint?: string;
  submit?: RunManifest["submit"];
};

export type BatchResult = {
  success: number;
  failed: number;
  skipped: number;
  aborted: number;
  cancelledBySignal: boolean;
  durationMs: number;
  batchId?: string;
  /** Top-level artifact id (batch id, or the solo run id). */
  artifactId?: string;
  /** Last solo/child run id (hex for solo; `rNN` under a batch). */
  runId?: string;
};

export type RunPolicyName = "safe" | "demo" | "load" | "watch";

export type RunPolicy = {
  name: RunPolicyName;
  description: string;
  defaults: BatchOverrides & {
    headed?: boolean;
    repeat?: number;
    concurrency?: number;
    delay?: string;
    once?: boolean;
    skipDuplicates?: boolean;
    continueOnError?: boolean;
    strict?: boolean;
    variantMode?: VariantMode;
  };
};

export type StepRunOptions = FormOptions & {
  assist?: boolean;
  headed?: boolean;
  /** Artifact run dir — `file` steps copy into `content/`. */
  runDir?: string;
  /** Live Forms accept categories keyed by question title. */
  liveAcceptByQuestion?: Record<string, string[]>;
  /** Called when a file step persists bytes into the artifact. */
  onContent?: (entry: ArtifactContentEntry) => void;
};

/** Form starters considered when CLI / policy did not set the field. */
export type FormRunStarters = {
  headed: boolean;
  repeat?: number;
};

/** Which CLI flags the user actually passed (for merge / provenance). */
export type PolicyExplicitFlags = {
  headed?: boolean;
  repeat?: boolean;
  concurrency?: boolean;
  delay?: boolean;
  once?: boolean;
  skipDuplicates?: boolean;
  continueOnError?: boolean;
  strict?: boolean;
  keepOpen?: boolean;
  variantMode?: boolean;
  assist?: boolean;
};

/** Length of one pooled answerable step (zip checks / show). */
export type PooledStepLength = { label: string; length: number };
