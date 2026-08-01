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

export function registerListCommand(program: Command): void {
  program
    .command("list")
    .description("List resolvable forms (cwd + library search path)")
    .option("--forms-dir <dir>", "Override forms library root for this command")
    .option("--policy", "Fetch live risk flags (slower)", false)
    .option("--json", "JSON output", false)
    .action(async (opts: { formsDir?: string; policy: boolean; json: boolean }) => {
      const lookup = lookupFromOpts(opts);
      const forms = listResolvableForms(lookup);
      if (!forms.length) {
        logger.warn("No forms found on search path. Try: gform add ./forms/foo.yaml");
        return;
      }
      const rows = [];
      for (const form of forms) {
        const config = loadFormConfig(form.path, lookup);
        const hist = readHistory().filter((h) => h.form === config.name);
        const row: Record<string, unknown> = {
          name: form.name,
          path: form.path,
          source: form.source,
          steps: config.steps.length,
          pools: configHasPools(config),
          history: {
            ok: hist.filter((h) => h.status === "success").length,
            fail: hist.filter((h) => h.status === "failed").length,
            skip: hist.filter((h) => h.status === "skipped").length,
          },
        };
        if (opts.policy) {
          try {
            const inspection = await inspectFormUrl(config.url);
            row.policy = formatPolicyFlags(inspection.flags);
          } catch (error) {
            row.policy = "inspect-failed";
            row.error = error instanceof Error ? error.message : String(error);
          }
        }
        rows.push(row);
        if (!opts.json) {
          const h = row.history as { ok: number; fail: number; skip: number };
          const pools = configHasPools(config) ? "pools" : "no-pools";
          const pol = opts.policy ? `\tpolicy=${row.policy}` : "";
          console.log(
            `${form.name}\t${form.path}\t${config.steps.length} steps\t${pools}\tok=${h.ok} fail=${h.fail} skip=${h.skip}${pol}`,
          );
        }
      }
      if (opts.json) console.log(JSON.stringify(rows, null, 2));
    });

}
