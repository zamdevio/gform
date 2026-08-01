/** CLI output / log / list policy — host-only (not core). */
export type CliRunOptions = {
  debug: boolean;
  quiet: boolean;
  silent: boolean;
  json: boolean;
  jsonPretty: boolean;
  noColor: boolean;
  noLogChannel: boolean;
  noLogPrefix: boolean;
  /** Global list top (`-T`); ignored when `full`. */
  top: number;
  /** Global full list (`-F`). */
  full: boolean;
};

const defaults: CliRunOptions = {
  debug: false,
  quiet: false,
  silent: false,
  json: false,
  jsonPretty: true,
  noColor: false,
  noLogChannel: false,
  noLogPrefix: false,
  top: 10,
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
