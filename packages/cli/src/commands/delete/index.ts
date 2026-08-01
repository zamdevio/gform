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

export function registerDeleteCommand(program: Command): void {
  program
    .command("delete")
    .description("Delete form YAML(s) from the global library only")
    .argument("<target>", "Form name or 'all'")
    .option("--yes", "Skip confirmation (required to actually delete)", false)
    .action((target: string, opts: { yes: boolean }) => {
      if (target === "all") {
        const preview = previewLibraryForms();
        console.log(`Library: ${getGformHome()}/forms`);
        console.log(`Total: ${preview.length} form(s)`);
        for (const row of preview) {
          console.log(
            `  - ${row.name}\tsteps=${row.steps}\tbytes=${row.bytes}\tmtime=${row.mtime}`,
          );
        }
        if (!opts.yes) {
          logger.warn("Pass --yes to delete all library forms. Forms only — use `gform clean` for artifacts.");
          process.exitCode = 1;
          return;
        }
        const removed = deleteAllLibraryForms();
        logger.success(`Deleted ${removed.length} library form(s)`);
        return;
      }

      if (!opts.yes) {
        const preview = previewLibraryForms().find(
          (f) => f.name === target.replace(/\.(ya?ml)$/i, ""),
        );
        if (preview) {
          console.log(
            `Will delete library form: ${preview.name} (${preview.steps} steps, ${preview.path})`,
          );
        } else {
          console.log(`Will delete library form named: ${target}`);
        }
        logger.warn("Pass --yes to confirm. Use `gform clean` for artifacts/history/auth.");
        process.exitCode = 1;
        return;
      }
      const path = deleteLibraryForm(target);
      logger.success(`Deleted ${path}`);
    });

}
