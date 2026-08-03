import { MAX_RUN_CONCURRENCY } from "../../shared/constants/index.js";

/**
 * Resolve effective workers from a requested `--concurrency` and `--repeat`.
 * Caps at {@link MAX_RUN_CONCURRENCY}, then at repeat (idle slots are useless).
 */
export function resolveRunConcurrency(input: {
  requested: number;
  repeat: number;
  max?: number;
}): { concurrency: number; warnings: string[] } {
  const max = input.max ?? MAX_RUN_CONCURRENCY;
  const repeat = Math.max(1, Math.floor(input.repeat));
  const requested = Math.max(1, Math.floor(input.requested));
  const concurrency = Math.min(requested, max, repeat);
  const warnings: string[] = [];

  if (concurrency < requested) {
    const reasons: string[] = [];
    if (requested > max) reasons.push(`worker max is ${max}`);
    if (Math.min(requested, max) > repeat) {
      reasons.push(`cannot exceed --repeat ${repeat}`);
    }
    warnings.push(
      `--concurrency ${requested} capped to ${concurrency} (${reasons.join("; ")}).`,
    );
  }

  return { concurrency, warnings };
}
