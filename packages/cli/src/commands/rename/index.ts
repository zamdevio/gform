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

export function registerRenameCommand(program: Command): void {
  program
    .command("rename")
    .description("Rename a form YAML in the library and cwd ./forms twin (if any)")
    .argument("<from>", "Current form name")
    .argument("<to>", "New form name")
    .option("--force", "Overwrite destination if it exists", false)
    .action((from: string, to: string, opts: { force: boolean }) => {
      const result = renameForm({ from, to, force: opts.force });
      logger.success(`Renamed ${result.from} → ${result.to}`);
      for (const path of result.renamed) {
        console.log(`  ${path}`);
      }
    });

}
