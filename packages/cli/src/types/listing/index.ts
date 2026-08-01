/** List truncation policy input (expgov / i18nprune `-T` / `-F`). */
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
