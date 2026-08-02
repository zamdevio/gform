import type { CliRunOptions } from "../../types/run/index.js";

/** Opt-in `--live` / `--progress` status line — never under json/quiet/silent/non-TTY. */
export function canPrintLiveProgress(run: CliRunOptions, flag: boolean): boolean {
  if (!flag) return false;
  if (run.json || run.quiet || run.silent) return false;
  if (!process.stderr.isTTY) return false;
  return true;
}
