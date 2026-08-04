import type { Command } from "commander";
import {
  listResolvableForms,
  loadFormConfig,
  inspectFormUrl,
  readHistory,
  formatPolicyFlags,
  configHasPools,
  getGformHome,
} from "@zamdevio/gform-core";
import { logger } from "../../shared/logger/index.js";
import { lookupFromOpts } from "../../shared/helpers.js";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkPath, linkUrl } from "../../shared/link/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerListCommand(program: Command): void {
  program
    .command("list")
    .description("List resolvable forms (cwd + library search path)")
    .option("--forms-dir <dir>", "Override forms library root for this command")
    .option("--policy", "Fetch live risk flags (slower)", false)
    .option("--json", "JSON output", false)
    .action(async (opts: { formsDir?: string; policy: boolean; json: boolean }) => {
      const timer = attachWallTimer();
      try {
      const run = getCliRunOptions();
      const lookup = lookupFromOpts(opts);
      const forms = listResolvableForms(lookup);
      if (!forms.length) {
        logger.warn("No forms found on search path. Try: gform add ./forms/foo.yaml");
        listing.footer("list", "fail", timer.elapsedMs());
        return;
      }

      const rows = [];
      for (const form of forms) {
        const config = loadFormConfig(form.path, lookup);
        const hist = readHistory().filter((h) => h.form === config.name);
        const history = {
          ok: hist.filter((h) => h.status === "success").length,
          fail: hist.filter((h) => h.status === "failed").length,
          skip: hist.filter((h) => h.status === "skipped").length,
        };
        const row: Record<string, unknown> = {
          name: form.name,
          path: form.path,
          url: config.url,
          source: form.source,
          steps: config.steps.length,
          pools: configHasPools(config),
          tags: config.tags?.length ? config.tags : undefined,
          variant: config.options.variantMode,
          unique: config.options.unique
            ? {
                scope: config.options.unique.scope,
                fields: config.options.unique.fields,
              }
            : undefined,
          history,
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
      }

      if (opts.json || run.json) {
        const pretty = run.jsonPretty !== false;
        console.log(pretty ? JSON.stringify(rows, null, 2) : JSON.stringify(rows));
        return;
      }

      const slice = applyListPolicy(rows, listPolicyFromRun(run));
      listing.meta({
        forms: String(rows.length),
        home: linkPath(getGformHome()),
        shown: slice.truncated ? `${slice.shown.length}/${slice.total}` : String(slice.total),
      });
      listing.blank();
      listing.section("Forms");
      for (const row of slice.shown) {
        const h = row.history as { ok: number; fail: number; skip: number };
        const pools = row.pools ? style.accent("pools") : style.dim("no-pools");
        const tags =
          Array.isArray(row.tags) && row.tags.length
            ? ` ${style.dim("·")} ${style.accent(row.tags.join(", "))}`
            : "";
        const unique =
          row.unique &&
          typeof row.unique === "object" &&
          row.unique !== null &&
          "scope" in row.unique
            ? ` ${style.dim("·")} ${style.warn(`unique:${String((row.unique as { scope: string }).scope)}`)}`
            : "";
        const variant =
          typeof row.variant === "string" && row.variant !== "rotate"
            ? ` ${style.dim("·")} ${style.accent(row.variant)}`
            : "";
        const stats = `${style.ok(`ok=${h.ok}`)} ${style.err(`fail=${h.fail}`)} ${style.dim(`skip=${h.skip}`)}`;
        const pol =
          opts.policy && row.policy != null
            ? ` ${style.dim("·")} ${style.warn(String(row.policy))}`
            : "";
        listing.bullet(
          `${style.bold(String(row.name))}  ${style.white(`${row.steps} steps`)} ${style.dim("·")} ${pools}${tags}${unique}${variant} ${style.dim("·")} ${stats}${pol}`,
        );
        listing.detail(linkPath(String(row.path)));
        if (typeof row.url === "string" && row.url) {
          listing.detail(linkUrl(row.url));
        }
      }
      listing.moreHidden(slice);
      listing.footer("list", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });
}
