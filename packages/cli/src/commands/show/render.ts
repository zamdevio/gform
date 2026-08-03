import type { FormConfig, Step } from "@zamdevio/gform-core";
import { configHasPools, stepSummary } from "@zamdevio/gform-core";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkPath, linkUrl } from "../../shared/link/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";

function poolLen(step: Step): number | undefined {
  if ("pool" in step && step.pool?.length) return step.pool.length;
  if ("pools" in step && step.pools?.length) {
    return step.pools.reduce((n, p) => n + p.length, 0);
  }
  return undefined;
}

/** Human listing of the form the engine would run — no network, no execute. */
export function renderFormShow(
  config: FormConfig,
  opts: { path: string; startedMs: number },
): void {
  const run = getCliRunOptions();
  const unique = config.options.unique;
  const uniqueLine = unique?.fields?.length
    ? `${unique.scope} · ${unique.fields.join(", ")}`
    : "(none)";

  listing.meta(
    {
      form: style.bold(style.white(config.name)),
      path: linkPath(opts.path),
      url: linkUrl(config.url),
      steps: String(config.steps.length),
      pools: configHasPools(config) ? style.accent("yes") : style.dim("no"),
      variant: style.accent(config.options.variantMode),
      unique: uniqueLine,
      headed: config.options.headed ? style.ok("yes") : style.dim("no"),
      repeat:
        config.options.repeat != null
          ? String(config.options.repeat)
          : style.dim("(omit)"),
      locale: config.options.locale,
      timeoutMs: String(config.options.timeoutMs),
    },
    run,
  );

  listing.blank(run);
  listing.section("Steps", run);
  const slice = applyListPolicy(config.steps, listPolicyFromRun(run));
  for (let i = 0; i < slice.shown.length; i += 1) {
    const step = slice.shown[i]!;
    const absIndex = config.steps.indexOf(step);
    const summary = stepSummary(step, absIndex >= 0 ? absIndex : i);
    const len = poolLen(step);
    const poolBit =
      len != null ? style.dim(` · pool×${len}`) : "";
    listing.bullet(`${summary}${poolBit}`, run);
  }
  listing.moreHidden(slice, run);
  listing.footer("show", "ok", Date.now() - opts.startedMs, run);
}
