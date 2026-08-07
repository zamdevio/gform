import type { FormOptions } from "../config/index.js";
import type { RunManifest } from "../artifacts/index.js";

import type { ArtifactContentEntry } from "../content/index.js";

export type VariantMode = "rotate" | "random" | "zip";

/** Attribution for multi-run / step debug lines (print-and-go + live slots). */
export type DebugLogContext = {
  runIndex?: number | null;
  runTotal?: number | null;
  stepIndex?: number | null;
  stepTotal?: number | null;
};

/** Prefer-ask menu ids (PA0+). Host implements the prompt; core only requests. */
export type PreferAskId =
  | "file-assist-fallback"
  | "file-resolve-fail"
  | "soft-wall-enable-assist"
  | "login-wall"
  | "browser-headed-fallback";

export type PreferAskChoice<T extends string = string> = {
  name: string;
  value: T;
  description?: string;
};

export type PreferAskRequest<T extends string = string> = {
  id: PreferAskId;
  question: string;
  choices: PreferAskChoice<T>[];
  context?: Record<string, string | number | boolean | null>;
};

/**
 * Host callback for `-pa`. Return the chosen value, or `null`/`undefined` to
 * decline (core keeps today’s fail/tip path). Cancel should return null or throw.
 * Non-generic so host stubs type-check; core narrows via `preferAskChoice<T>`.
 */
export type PreferAskHost = (
  req: PreferAskRequest,
) => Promise<string | null | undefined>;

/** Free-text follow-ups after a prefer-ask rematch choice (path / url / id / bytes). */
export type PreferAskTextId =
  | "file-local-path"
  | "file-gdrive-id"
  | "file-gdrive-link"
  | "file-remote-url"
  | "file-max-bytes";

export type PreferAskTextRequest = {
  id: PreferAskTextId;
  question: string;
  default?: string;
};

export type PreferAskTextHost = (
  req: PreferAskTextRequest,
) => Promise<string | null | undefined>;

export type RunOverrides = {
  headed?: boolean;
  keepOpen?: boolean;
  auth?: boolean;
  /** Profile name; omit → active profile when `auth` is set. */
  authProfile?: string;
  strict?: boolean;
  /** Soft-wall human assist (captcha/login/validation). Default: TTY. */
  assist?: boolean;
  /** Ask before auto-deciding soft walls / file assist fallback (`-pa`). */
  preferAsk?: boolean;
  /** Host-supplied prompt; required for interactive prefer-ask. */
  onPreferAsk?: PreferAskHost;
  /** Host free-text input for rematch path/url/id/maxBytes. */
  onPreferAskText?: PreferAskTextHost;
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
  | "--delay"
  | `policy ${string}`
  | "form.yaml"
  | "default";

export type BatchProvenance = {
  headed: RunSettingSource;
  repeat: RunSettingSource;
  concurrency: RunSettingSource;
  delay: RunSettingSource;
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
  preferAsk?: boolean;
  onPreferAsk?: PreferAskHost;
  onPreferAskText?: PreferAskTextHost;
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
  preferAsk?: boolean;
};

/** Length of one pooled answerable step (zip checks / view). */
export type PooledStepLength = { label: string; length: number };
