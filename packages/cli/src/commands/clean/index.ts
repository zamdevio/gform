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

export function registerCleanCommand(program: Command): void {
  const clean = program
    .command("clean")
    .description("Clean generated data (artifacts/history/auth). Never deletes forms — use delete.");

  clean
    .command("preview")
    .description("Show what clean would touch")
    .action(() => {
      const preview = cleanPreview();
      console.log(`GFORM_HOME=${preview.home}`);
      console.log(`artifacts=${preview.artifacts.length}`);
      console.log(`historyLines=${preview.historyLines}`);
      console.log(`auth=${preview.authExists ? "present" : "missing"}`);
      console.log("Forms are NOT cleaned here — use: gform delete <name>|all --yes");
      for (const a of preview.artifacts.slice(0, 20)) {
        console.log(`  - [${a.kind}] ${a.id}\tform=${a.form ?? "?"}\tpolicy=${a.policy ?? "-"}`);
      }
      if (preview.artifacts.length > 20) {
        console.log(`  … +${preview.artifacts.length - 20} more`);
      }
    });

  clean
    .command("artifacts")
    .description("Remove run artifacts under GFORM_HOME/artifacts")
    .option("--yes", "Confirm deletion", false)
    .option("--older-than <days>", "Only remove artifacts older than N days")
    .action((opts: { yes: boolean; olderThan?: string }) => {
      const preview = cleanPreview();
      console.log(`Artifacts to consider: ${preview.artifacts.length}`);
      if (!opts.yes) {
        logger.warn("Pass --yes to delete artifacts.");
        process.exitCode = 1;
        return;
      }
      const olderThanDays = opts.olderThan ? Number(opts.olderThan) : undefined;
      const result = cleanArtifacts({ yes: true, olderThanDays });
      logger.success(`Removed ${result.removed.length}; kept ${result.kept.length}`);
    });

  clean
    .command("history")
    .description("Clear history.jsonl")
    .option("--yes", "Confirm", false)
    .action((opts: { yes: boolean }) => {
      if (!opts.yes) {
        logger.warn(`Would clear ${readHistory().length} history lines. Pass --yes.`);
        process.exitCode = 1;
        return;
      }
      const n = cleanHistory({ yes: true });
      logger.success(`Cleared ${n} history lines`);
    });

  clean
    .command("auth")
    .description("Remove saved Google session")
    .option("--yes", "Confirm", false)
    .action((opts: { yes: boolean }) => {
      if (!opts.yes) {
        logger.warn("Pass --yes to delete auth session.");
        process.exitCode = 1;
        return;
      }
      const ok = cleanAuth({ yes: true });
      logger.success(ok ? "Auth session removed" : "No auth session found");
    });

  clean.action(() => {
    logger.info("Use: gform clean preview | artifacts | history | auth");
    logger.info("Forms are never cleaned here — use gform delete");
  });

}
