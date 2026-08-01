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

export function registerAddCommand(program: Command): void {
  program
    .command("add")
    .description("Validate and install a form YAML into the global library")
    .argument("<source>", "Form name or path to YAML")
    .option("--save-as <name>", "Library basename to save as")
    .option("--force", "Overwrite existing library form", false)
    .option("--forms-dir <dir>", "Override forms lookup root for source name")
    .action(
      (source: string, opts: { saveAs?: string; force: boolean; formsDir?: string }) => {
        const result = addFormToLibrary({
          source,
          saveAs: opts.saveAs,
          force: opts.force,
          lookup: lookupFromOpts(opts),
        });
        logger.success(`Added ${result.name} → ${result.path}`);
      },
    );

}
