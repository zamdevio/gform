import type {
  BatchOverrides,
  BatchProvenance,
  FormConfig,
} from "@zamdevio/gform-core";
import {
  configHasPools,
  getActiveAuthProfileName,
  listAuthProfiles,
  MAX_RUN_CONCURRENCY,
} from "@zamdevio/gform-core";
import { listing } from "../../shared/listing/index.js";
import { linkPath, linkUrl } from "../../shared/link/index.js";
import { getCliRunOptions } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";

function withSource(value: string, source: string): string {
  return `${value}${style.dim(` · ${source}`)}`;
}

/** Primary listing block before step spam. Quiet keeps it; silent/json hide it. */
export function printRunIntro(
  config: FormConfig,
  overrides: BatchOverrides,
  opts: {
    formPath: string;
    batchId?: string;
    sources?: BatchProvenance;
  },
): void {
  const run = getCliRunOptions();
  const repeat = Math.max(1, overrides.repeat ?? 1);
  const concurrency = Math.min(
    MAX_RUN_CONCURRENCY,
    Math.max(1, overrides.concurrency ?? 1),
  );
  const headed = overrides.headed ?? false;
  let authLine = "none";
  let authVerify: string | undefined;
  if (overrides.auth) {
    const name =
      overrides.authProfile?.trim() ||
      getActiveAuthProfileName() ||
      "(resolving…)";
    authLine = name;
    const info = listAuthProfiles().find((p) => p.name === name);
    if (info?.lastVerifyStatus) {
      authVerify = info.lastVerifyStatus;
      authLine = `${name} [${info.lastVerifyStatus}]`;
    } else if (info && !info.lastVerifiedAt) {
      authVerify = "never";
      authLine = `${name} [never]`;
    }
  }
  // Headless never pauses — intro matches effective assist (same as canAssistRun).
  let assist: string;
  if (!headed) {
    assist =
      overrides.assist === false ? "off (headless)" : "off (headless · auto)";
  } else if (overrides.assist === false) {
    assist = "off";
  } else if (overrides.assist === true) {
    assist = "on";
  } else {
    assist = "auto";
  }

  const unique = config.options.unique;
  const uniqueLine = unique?.fields?.length
    ? `${unique.scope} · ${unique.fields.join(", ")}`
    : "(none)";

  let dedupe = "off";
  if (overrides.once && overrides.skipDuplicates) dedupe = "once+skip-duplicates";
  else if (overrides.once) dedupe = "once";
  else if (overrides.skipDuplicates) dedupe = "skip-duplicates";

  const sources = opts.sources;
  const headedValue = headed ? "yes" : "no";
  const repeatValue = String(repeat);
  const concurrencyValue = String(concurrency);
  const delayRaw = overrides.delay?.trim();
  const delayValue = delayRaw ? delayRaw : "off";

  listing.meta(
    {
      form: config.name,
      path: linkPath(opts.formPath),
      url: linkUrl(config.url),
      steps: String(config.steps.length),
      pools: configHasPools(config) ? "yes" : "no",
      unique: uniqueLine,
      policy: overrides.policy ?? "(none)",
      repeat: sources
        ? withSource(repeatValue, sources.repeat)
        : repeatValue,
      concurrency: sources
        ? withSource(concurrencyValue, sources.concurrency)
        : concurrencyValue,
      delay: sources
        ? withSource(delayValue, sources.delay)
        : delayValue,
      headed: sources
        ? withSource(headedValue, sources.headed)
        : headedValue,
      auth: authLine,
      authVerify,
      assist,
      strict: overrides.strict ? "yes" : "no",
      dedupe,
      variant: overrides.variantMode ?? config.options.variantMode,
      batch: opts.batchId ?? (repeat > 1 ? "starting…" : undefined),
    },
    run,
  );
  listing.blank(run);
  listing.summary(
    `${style.bold(config.name)} ${style.dim("·")} ${repeat}× ${style.dim("·")} ${concurrency} worker${concurrency === 1 ? "" : "s"}`,
    run,
  );
  listing.blank(run);
}
