import { isReservedFormName } from "../constants/forms.js";
import { ConfigError } from "../../utils/errors.js";

/** Throw when a library form name would shadow `gform run` subcommands. */
export function assertFormNameAllowed(name: string): void {
  const bare = name.trim().replace(/\.(ya?ml)$/i, "");
  if (!bare) return;
  if (!isReservedFormName(bare)) return;
  throw new ConfigError(
    `Form name "${bare}" is reserved for run subcommands (list, show, last — aliases ls, sh). Choose another name.`,
  );
}
