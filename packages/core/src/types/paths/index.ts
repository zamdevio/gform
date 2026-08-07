import type { HostKind } from "../system/index.js";

/** Injectable inputs for {@link resolveGformHome} — production callers use `getGformHome()`. */
export type ResolveGformHomeInput = {
  env?: NodeJS.Dict<string | undefined>;
  /** Override `os.homedir()`. */
  userHome?: string;
  /** Override host detection. */
  host?: HostKind;
};
