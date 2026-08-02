/** CLI live batch status-line types. */
export type BatchProgressPhase = "start" | "ok" | "fail" | "skip" | "abort";

export type BatchStatusLineOptions = {
  form: string;
  total: number;
  concurrency: number;
  enabled: boolean;
};
