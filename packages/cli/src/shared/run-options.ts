import { DEFAULT_LIST_TOP } from "./constants/index.js";
import type { CliRunOptions } from "../types/run/index.js";

const defaults: CliRunOptions = {
  debug: false,
  quiet: false,
  silent: false,
  json: false,
  jsonPretty: true,
  noColor: false,
  noLogChannel: false,
  noLogPrefix: false,
  noBanner: false,
  top: DEFAULT_LIST_TOP,
  full: false,
};

let current: CliRunOptions = { ...defaults };

export function getCliRunOptions(): CliRunOptions {
  return current;
}

export function setCliRunOptions(next: Partial<CliRunOptions>): void {
  current = { ...current, ...next };
}

/** List policy fragment from current globals. */
export function listPolicyFromRun(run = current): { top: number; full: boolean } {
  return { top: run.top, full: run.full };
}
