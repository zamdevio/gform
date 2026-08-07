export type BatchProgressPhase =
  | "start"
  | "ok"
  | "fail"
  | "skip"
  | "abort"
  | "delay"
  | "delay-done";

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
  | "delaying"
  | "ok"
  | "fail"
  | "skip"
  | "abort";

export type WorkerSlot = {
  runIndex: number | null;
  status: WorkerSlotStatus;
  detail: string;
  /** Latest `-d` breadcrumb for a child `└──` line under this worker (live only). */
  debugLine: string | null;
};
