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

export function registerEditCommand(program: Command): void {
  program
    .command("edit")
    .description("Open a form YAML in an editor, or interactively update answers")
    .argument("<form>", "Form name or YAML path")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .option("--editor <bin>", "Editor binary (cursor|code|nano|vim|…); else $EDITOR")
    .option("--ask", "Interactively update answer fields", false)
    .option("--print", "Print resolved path only", false)
    .action(
      async (
        form: string,
        opts: {
          formsDir?: string;
          editor?: string;
          ask: boolean;
          print: boolean;
        },
      ) => {
        await editForm({
          target: form,
          ask: opts.ask,
          editor: opts.editor,
          print: opts.print,
          openAfterAsk: opts.ask && Boolean(opts.editor),
          lookup: lookupFromOpts(opts),
        });
      },
    );

}
