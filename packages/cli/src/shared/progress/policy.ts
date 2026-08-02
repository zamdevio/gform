import type { CliRunOptions } from "../../types/run/index.js";

/**
 * Live worker panel is **default** on a human TTY.
 * Opt out with `--no-live` / `-nl`. Never under json / quiet / silent / non-TTY.
 */
export function canPrintLiveProgress(
  run: CliRunOptions,
  opts?: { noLive?: boolean },
): boolean {
  if (opts?.noLive) return false;
  if (run.json || run.quiet || run.silent) return false;
  if (!process.stderr.isTTY) return false;
  return true;
}
