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
  /** Skip the command box banner (and help header when synced). */
  noBanner: boolean;
  /** Global list top (`-T`); ignored when `full`. */
  top: number;
  /** Global full list (`-F`). */
  full: boolean;
};
