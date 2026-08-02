/**
 * Hard ceiling for parallel batch workers (`--concurrency` / `-C`).
 * `-C` is the knob; this is only a safety rail (Playwright browsers are heavy).
 * Default listing `-T 10` can hide extra live rows when concurrency is above 10.
 */
export const MAX_RUN_CONCURRENCY = 16 as const;
