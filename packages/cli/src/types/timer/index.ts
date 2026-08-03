/**
 * Wall clock for a CLI run, excluding intervals blocked on user input
 * ({@link duringPrompt} via pause/resume).
 */
export type WallTimer = {
  /** Exclude elapsed time until {@link resume} (nested pauses stack). */
  pause(): void;
  /** Undo one {@link pause}; excluded interval is summed when nesting returns to zero. */
  resume(): void;
  /** Milliseconds since creation, minus completed pause intervals (and active pause). */
  elapsedMs(): number;
};
