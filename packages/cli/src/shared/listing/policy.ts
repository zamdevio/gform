/**
 * List truncation policy (expgov / i18nprune `-T` / `-F`).
 * Host-owned presentation — easy to reuse from any list command.
 */

import { DEFAULT_LIST_TOP } from "../constants/index.js";
import type { ListPolicyInput, ListSlice } from "../../types/listing/index.js";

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
