import {
  configHasPools,
  listResolvableForms,
  loadFormConfig,
  type LookupOptions,
} from "@zamdevio/gform-core";
import { style } from "../style.js";
import { pickOne } from "./one.js";
import { pickSep } from "./style.js";

const EMPTY_FORMS =
  "No forms found. Try: gform init <url>  ·  gform add ./forms/foo.yaml  ·  gform list";

/** One-line form row for TTY pickers. */
function formatFormChip(
  form: { name: string; path: string; source: string },
  lookup: LookupOptions = {},
): string {
  const parts: string[] = [style.bold(form.name)];
  try {
    const config = loadFormConfig(form.path, lookup);
    parts.push(pickSep(), style.white(`${config.steps.length} steps`));
    if (configHasPools(config)) {
      parts.push(pickSep(), style.accent("pools"));
    }
  } catch {
    // Broken YAML still selectable by name — chip stays honest.
  }
  parts.push(pickSep(), style.dim(form.source));
  return parts.join(" ");
}

/** TTY: pick a resolvable form name. Non-TTY (multi): error — pass the name. */
export async function pickFormName(
  lookup: LookupOptions = {},
  opts?: { usage?: string },
): Promise<string> {
  const forms = listResolvableForms(lookup);
  return pickOne({
    message: "Select form",
    choices: forms.map((f) => ({
      name: formatFormChip(f, lookup),
      value: f.name,
      short: f.name,
    })),
    emptyError: EMPTY_FORMS,
    cancelError: "Form selection cancelled.",
    nonTty: "error",
    nonTtyError:
      opts?.usage ??
      "Pass a form name or path (non-interactive). Example: gform view <form>",
  });
}
