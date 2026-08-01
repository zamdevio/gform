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

export function registerPoliciesCommand(program: Command): void {
  program
    .command("policies")
    .description("List named run policy presets")
    .option("--json", "JSON output", false)
    .action((opts: { json: boolean }) => {
      const policies = listPolicies();
      if (opts.json) {
        console.log(JSON.stringify(policies, null, 2));
        return;
      }
      for (const policy of policies) {
        const d = policy.defaults;
        console.log(
          `${policy.name}\t${policy.description}\trepeat=${d.repeat ?? 1} concurrency=${d.concurrency ?? 1}`,
        );
      }
      console.log("\nUsage: gform run <form> --policy load");
    });

}
