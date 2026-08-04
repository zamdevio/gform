/** Manifest / verify status for one resolved file used by a `file` step. */
export type ContentSourceKind = "local" | "remote";

export type ContentStatus =
  | "uploaded"
  | "assisted"
  | "failed"
  | "skipped"
  | "verified";

/** One content entry on a run manifest (`artifacts/<id>/content/…`). */
export type ArtifactContentEntry = {
  question: string;
  source: string;
  sourceKind: ContentSourceKind;
  /** Artifact-relative path, e.g. `content/resume.pdf`. */
  path: string;
  sha256: string;
  mime: string;
  bytes: number;
  accept?: string[];
  status: ContentStatus;
};

/** Resolved bytes ready for upload / verify (from local path or cache). */
export type ResolvedContent = {
  absolutePath: string;
  source: string;
  sourceKind: ContentSourceKind;
  sha256: string;
  mime: string;
  bytes: number;
  /** Original filename hint for artifact copy. */
  filename: string;
  /** True when bytes came from `$GFORM_HOME/cache/files`. */
  cacheHit: boolean;
};

export type AcceptMatchResult = {
  ok: boolean;
  /** Effective accept tokens after normalize (empty = any). */
  effective: string[];
  mime: string;
  /** Why it failed when `ok` is false. */
  reason?: string;
};

export type ContentVerifyVerdict = {
  question: string;
  ok: boolean;
  source?: string;
  mime?: string;
  accept?: string[];
  error?: string;
  notices: string[];
};
