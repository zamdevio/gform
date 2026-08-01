import type { Command } from "commander";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  listResolvableForms,
  loadFormConfig,
  interactiveGoogleLogin,
  formatInspection,
  inspectFormUrl,
  findArtifact,
  listArtifactEntries,
  readBatchManifest,
  readManifest,
  formatAnswersBlock,
  readHistory,
  addFormToLibrary,
  cleanArtifacts,
  cleanAuth,
  cleanHistory,
  cleanPreview,
  deleteAllLibraryForms,
  deleteLibraryForm,
  previewLibraryForms,
  renameForm,
  verifyForm,
  formatPolicyFlags,
  getPolicy,
  listPolicies,
  mergePolicyWithCli,
  initFormFromUrl,
  runFormBatch,
  configHasPools,
  defaultAuthPath,
  formsLibraryDir,
  getGformHome,
  GformError,
  logger,
} from "@zamdevio/gform-core";
import { editForm } from "../../edit/index.js";
import { lookupFromOpts, argvHas } from "../../shared/helpers.js";

export function registerInspectCommand(program: Command): void {
  program
    .command("inspect")
    .description("Fetch public form metadata + risk flags")
    .argument("<target>", "Form name, YAML path, or Google Form URL")
    .option("--forms-dir <dir>", "Override forms library root")
    .option("--json", "JSON output", false)
    .action(async (target: string, opts: { formsDir?: string; json: boolean }) => {
      const url = /^https?:\/\//i.test(target)
        ? target
        : loadFormConfig(target, lookupFromOpts(opts)).url;
      const inspection = await inspectFormUrl(url);
      if (opts.json) console.log(JSON.stringify(inspection, null, 2));
      else console.log(formatInspection(inspection));
    });

}
