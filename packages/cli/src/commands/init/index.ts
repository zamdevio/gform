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

export function registerInitCommand(program: Command): void {
  program
    .command("init")
    .description("Scaffold a form YAML from a public Google Form URL")
    .argument("<url>", "Google Forms viewform URL")
    .option("--name <name>", "Form name (default: form title)")
    .option("--out <path>", "Write YAML here (default: $GFORM_HOME/forms/<name>.yaml)")
    .option("--cwd", `Also write ./forms/<name>.yaml`, false)
    .option("--force", "Overwrite existing file", false)
    .action(
      async (
        url: string,
        opts: { name?: string; out?: string; cwd: boolean; force: boolean },
      ) => {
        const result = await initFormFromUrl({
          url,
          name: opts.name,
          outPath: opts.out,
          force: opts.force,
        });
        logger.success(`Wrote ${result.path}`);
        logger.info(
          `${result.inspection.questionCount} question(s) · review placeholders before run`,
        );

        if (opts.cwd) {
          const local = await initFormFromUrl({
            url,
            name: result.name,
            outPath: join(process.cwd(), "forms", `${result.name}.yaml`),
            force: opts.force,
          });
          logger.success(`Also wrote ${local.path}`);
        }

        if (!opts.out && !opts.cwd) {
          logger.info(`Library: ${formsLibraryDir()}`);
        }
      },
    );

}
