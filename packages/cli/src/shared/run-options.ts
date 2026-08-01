/** CLI output / log policy — host-only (not core). */
export type CliRunOptions = {
  debug: boolean;
  quiet: boolean;
  silent: boolean;
  json: boolean;
  jsonPretty: boolean;
  noColor: boolean;
  noLogChannel: boolean;
  noLogPrefix: boolean;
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
};

let current: CliRunOptions = { ...defaults };

export function getCliRunOptions(): CliRunOptions {
  return current;
}

export function setCliRunOptions(next: Partial<CliRunOptions>): void {
  current = { ...current, ...next };
}
