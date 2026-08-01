import { resolveFormPath, type LookupOptions, type FormConfig } from "@zamdevio/gform-core";
import { runAskRepl } from "./menu.js";
import { openInEditor, resolveEditor } from "./editor.js";

export { openInEditor, resolveEditor };

export function resolveEditPath(
  target: string,
  lookup: LookupOptions = {},
): string {
  return resolveFormPath(target, lookup);
}

/** Full interactive config REPL. */
export async function askAndWriteForm(filePath: string): Promise<FormConfig> {
  return runAskRepl(filePath);
}

export async function editForm(opts: {
  target: string;
  ask?: boolean;
  editor?: string;
  print?: boolean;
  openAfterAsk?: boolean;
  lookup?: LookupOptions;
}): Promise<{ path: string }> {
  const path = resolveEditPath(opts.target, opts.lookup);

  if (opts.print) {
    console.log(path);
    return { path };
  }

  if (opts.ask) {
    await askAndWriteForm(path);
    if (opts.openAfterAsk) {
      openInEditor(path, opts.editor);
    }
    return { path };
  }

  openInEditor(path, opts.editor);
  return { path };
}
