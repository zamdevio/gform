/**
 * List truncation policy (expgov / i18nprune `-T` / `-F`).
 * Host-owned presentation — easy to reuse from any list command.
 */

export const DEFAULT_LIST_TOP = 10;

export type ListPolicyInput = {
  /** Show at most N rows (ignored when `full`). */
  top?: number;
  /** Show all rows. */
  full?: boolean;
};

export type ListSlice<T> = {
  shown: T[];
  hidden: number;
  truncated: boolean;
  total: number;
  /** Effective limit used (Infinity when full). */
  limit: number;
};

/** Resolve how many rows to show. `full` wins over `top`. */
export function resolveListLimit(input: ListPolicyInput = {}): number {
  if (input.full) return Number.POSITIVE_INFINITY;
  if (typeof input.top === "number" && Number.isFinite(input.top) && input.top > 0) {
    return Math.floor(input.top);
  }
  return DEFAULT_LIST_TOP;
}

/** Slice a list for human primary output. */
export function applyListPolicy<T>(
  items: readonly T[],
  input: ListPolicyInput = {},
): ListSlice<T> {
  const limit = resolveListLimit(input);
  const total = items.length;
  if (total <= limit) {
    return { shown: [...items], hidden: 0, truncated: false, total, limit };
  }
  const shown = items.slice(0, limit);
  return {
    shown,
    hidden: total - shown.length,
    truncated: true,
    total,
    limit,
  };
}
