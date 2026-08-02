/** CLI live batch progress types. */
export type BatchProgressPhase = "start" | "ok" | "fail" | "skip" | "abort";

export type BatchStatusLineOptions = {
  form: string;
  total: number;
  concurrency: number;
  enabled: boolean;
};

export type WorkerSlotStatus = "idle" | "active" | "ok" | "fail" | "skip" | "abort";

export type WorkerSlot = {
  runIndex: number | null;
  status: WorkerSlotStatus;
  detail: string;
};
