import type { FormConfig, Step } from "@zamdevio/gform-core";
import { configHasPools, pagesFromYamlSteps, stepSummary } from "@zamdevio/gform-core";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkPath, linkUrl } from "../../shared/link/index.js";
import { logger } from "../../shared/logger/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";
import { listZipPersonaRows } from "./personas.js";
import { listPoolRows, poolsHaveUnequalLengths } from "./pools.js";

function poolLen(step: Step): number | undefined {
  if ("pool" in step && step.pool?.length) return step.pool.length;
  if ("pools" in step && step.pools?.length) return step.pools.length;
  return undefined;
}

function withSource(value: string, source: string): string {
  return `${value}${style.dim(` · ${source}`)}`;
}

/** Human listing of the form the engine would run — no network, no execute. */
export function renderFormView(
  config: FormConfig,
  opts: { path: string; durationMs: number },
): void {
  const run = getCliRunOptions();
  const unique = config.options.unique;
  const uniqueLine = unique?.fields?.length
    ? `${unique.scope} · ${unique.fields.join(", ")}`
    : "(none)";

  const headedValue = config.options.headed ? style.ok("yes") : style.dim("no");
  const repeatValue =
    config.options.repeat != null
      ? style.white(String(config.options.repeat))
      : style.dim("(omit → 1 at run)");
  const pages = pagesFromYamlSteps(config.steps);

  listing.meta(
    {
      form: style.bold(style.white(config.name)),
      path: linkPath(opts.path),
      url: linkUrl(config.url),
      description: config.description,
      tags: config.tags?.length ? config.tags.join(", ") : undefined,
      steps: String(config.steps.length),
      pages: pages > 0 ? String(pages) : undefined,
      sections: pages > 0 ? String(pages) : undefined,
      pools: configHasPools(config) ? style.accent("yes") : style.dim("no"),
      variant: style.accent(config.options.variantMode),
      unique: uniqueLine,
      headed: withSource(headedValue, "form.yaml starter"),
      repeat: withSource(repeatValue, "form.yaml starter"),
      locale: config.options.locale,
      timeoutMs: String(config.options.timeoutMs),
    },
    run,
  );

  logger.tip("headed / repeat are form starters — CLI flags and --policy win at run");

  const poolRows = listPoolRows(config);
  if (poolRows.length) {
    listing.blank(run);
    listing.section("Pools", run);
    const slice = applyListPolicy(poolRows, listPolicyFromRun(run));
    for (const row of slice.shown) {
      listing.bullet(
        `${style.white(row.label)}  ${style.dim("·")}  ${style.accent(`×${row.length}`)}`,
        run,
      );
    }
    listing.moreHidden(slice, run);
    if (poolsHaveUnequalLengths(poolRows)) {
      if (config.options.variantMode === "zip") {
        logger.err(
          "variantMode zip requires equal pool lengths — gform verify / run will fail",
        );
      } else {
        logger.warn(
          `Unequal pool lengths under variantMode=${config.options.variantMode} (${poolRows
            .map((r) => `${r.label}=${r.length}`)
            .join(", ")}) — rows can desync across repeats. Tip: use equal lengths, or variantMode: zip for persona rows.`,
        );
      }
    } else if (config.options.variantMode === "zip") {
      listing.blank(run);
      listing.section("Personas (zip)", run);
      const personas = listZipPersonaRows(config);
      const pSlice = applyListPolicy(personas, listPolicyFromRun(run));
      for (const row of pSlice.shown) {
        listing.bullet(
          `${style.dim(`#${row.index}`)}  ${row.cells.join(` ${style.dim("·")} `)}`,
          run,
        );
      }
      listing.moreHidden(pSlice, run);
      logger.tip(`Use gform run <form> -r ${personas.length} for one pass per persona row`);
    }
  }

  listing.blank(run);
  listing.section("Steps", run);
  const slice = applyListPolicy(config.steps, listPolicyFromRun(run));
  let page = 1;
  const paintedPage = new Set<number>();
  for (let i = 0; i < slice.shown.length; i += 1) {
    const step = slice.shown[i]!;
    const absIndex = config.steps.indexOf(step);
    // Reconstruct page from full step list for markers
    if (absIndex >= 0) {
      page = 1;
      for (let j = 0; j < absIndex; j += 1) {
        if (config.steps[j]!.action === "next") page += 1;
      }
    }
    if (pages > 1 && !paintedPage.has(page)) {
      listing.bullet(
        `${style.magenta(`[section ${page}/${pages}]`)} ${style.bold(`Page ${page}`)}`,
        run,
      );
      paintedPage.add(page);
    }
    const summary = stepSummary(step, absIndex >= 0 ? absIndex : i);
    const len = poolLen(step);
    const poolBit = len != null ? style.dim(` · pool×${len}`) : "";
    listing.bullet(`${summary}${poolBit}`, run);
    if (step.action === "file") {
      const bits = [
        step.accept?.length ? `accept [${step.accept.join(", ")}]` : null,
        step.maxFiles != null ? `maxFiles ${step.maxFiles}` : null,
        step.maxBytes != null ? `maxBytes ${step.maxBytes}` : null,
        step.source
          ? `source ${step.source.type}`
          : "source (assist-only)",
      ].filter(Boolean);
      if (bits.length) {
        listing.detail(style.dim(bits.join(` ${style.dim("·")} `)), run);
      }
    }
  }
  listing.moreHidden(slice, run);
  listing.footer("view", "ok", opts.durationMs, run);
}
