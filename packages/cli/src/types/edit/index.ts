export type EditCancelSignal = "SIGINT" | "SIGTSTP" | "SIGTERM" | "unknown";

/** Outcome of `gform edit --ask` (for richer CLI summary). */
export type EditAskResult = {
  path: string;
  name: string;
  saved: boolean;
  /** Quit with unsaved changes discarded. */
  discardedDirty: boolean;
  stepCount: number;
};
