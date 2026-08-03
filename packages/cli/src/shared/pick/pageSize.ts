import {
  PICK_PAGE_DEFAULT,
  PICK_PAGE_MAX,
  PICK_PAGE_MIN,
} from "../constants/index.js";

/**
 * Resolve TTY picker viewport height.
 * Default 10; honor explicit Top (`-T` / `--top`) clamped to [3, 15]; never exceed choice count.
 */
export function resolvePickPageSize(opts: {
  choiceCount: number;
  /** Raw Top when the user passed `-T` / `--top`; omit when unset. */
  requestedTop?: number;
}): { pageSize: number; warn?: string } {
  const count = Math.max(opts.choiceCount, 1);
  let want = PICK_PAGE_DEFAULT;
  let warn: string | undefined;

  if (opts.requestedTop != null && Number.isFinite(opts.requestedTop)) {
    const raw = Math.floor(opts.requestedTop);
    if (raw > PICK_PAGE_MAX) {
      warn = `Picker shows at most ${PICK_PAGE_MAX} rows (got Top ${raw}).`;
      want = PICK_PAGE_MAX;
    } else if (raw < PICK_PAGE_MIN) {
      warn = `Picker shows at least ${PICK_PAGE_MIN} rows (got Top ${raw}).`;
      want = PICK_PAGE_MIN;
    } else {
      want = raw;
    }
  }

  return { pageSize: Math.min(count, want), warn };
}
