import {
  loadFormConfig,
  resolveFormPath,
  type LookupOptions,
} from "@zamdevio/gform-core";
import { runAskRepl } from "./menu.js";
import { openInEditor } from "./editor.js";
import { formatEditorAgentPrompt } from "./agent.js";
import { duringPrompt } from "../shared/timer/index.js";
import { listing } from "../shared/listing/index.js";
import { logger } from "../shared/logger/index.js";
import { linkPath, linkUrl } from "../shared/link/index.js";
import { getCliRunOptions } from "../shared/run-options.js";
import type { EditAskResult } from "../types/edit/index.js";

function resolveEditPath(target: string, lookup: LookupOptions = {}): string {
  return resolveFormPath(target, lookup);
}

function printEditorAgentHandoff(formPath: string): void {
  logger.tip("Agent handoff — paste into your coding agent after the editor closes:");
  console.log("");
  console.log(formatEditorAgentPrompt(formPath));
  console.log("");
}

export async function editForm(opts: {
  target: string;
  ask?: boolean;
  editor?: string;
  print?: boolean;
  openAfterAsk?: boolean;
  lookup?: LookupOptions;
}): Promise<{ path: string; ask?: EditAskResult }> {
  const path = resolveEditPath(opts.target, opts.lookup);

  if (opts.print) {
    console.log(path);
    return { path };
  }

  if (opts.ask) {
    const ask = await runAskRepl(path);
    if (opts.openAfterAsk) {
      await duringPrompt(async () => {
        openInEditor(path, opts.editor);
      });
      logger.info(`Opened editor after ask · ${linkPath(path)}`);
      printEditorAgentHandoff(path);
    }
    return { path, ask };
  }

  const config = loadFormConfig(path);
  const run = getCliRunOptions();
  listing.meta(
    {
      form: config.name,
      path: linkPath(path),
      url: linkUrl(config.url),
      steps: String(config.steps.length),
      variant: config.options.variantMode,
    },
    run,
  );
  listing.blank(run);
  await duringPrompt(async () => {
    openInEditor(path, opts.editor);
  });
  printEditorAgentHandoff(path);
  return { path };
}
