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

export function registerVerifyCommand(program: Command): void {
  program
    .command("verify")
    .alias("validate")
    .description("Validate form YAML(s) via the same lookup layer as run")
    .argument("[target]", "Form name/path (omit = verify global library)")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .action((target: string | undefined, opts: { formsDir?: string }) => {
      const results = verifyForm(target, lookupFromOpts(opts));
      if (!results.length) {
        logger.warn("Nothing to verify.");
        return;
      }
      let failed = 0;
      for (const row of results) {
        if (row.ok) logger.success(`${row.name} → ${row.path}`);
        else {
          failed += 1;
          logger.error(`${row.name}: ${row.error}`);
        }
      }
      if (failed) process.exitCode = 1;
    });

}
