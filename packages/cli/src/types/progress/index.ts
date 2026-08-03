/** CLI live batch progress types. */
export type BatchProgressPhase = "start" | "ok" | "fail" | "skip" | "abort";

export type BatchStatusLineOptions = {
  form: string;
  total: number;
  concurrency: number;
  enabled: boolean;
  /** Max worker rows to paint (from `-T` / `--top`). */
  top?: number;
  /** Show every worker row (from `-F` / `--full`). */
  full?: boolean;
};

export type WorkerSlotStatus =
  | "idle"
  | "active"
  | "paused"
  | "ok"
  | "fail"
  | "skip"
  | "abort";

export type WorkerSlot = {
  runIndex: number | null;
  status: WorkerSlotStatus;
  detail: string;
};
