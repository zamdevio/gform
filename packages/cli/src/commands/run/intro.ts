import type { BatchOverrides, FormConfig } from "@zamdevio/gform-core";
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

/** Primary listing block before step spam. Quiet keeps it; silent/json hide it. */
export function printRunIntro(
  config: FormConfig,
  overrides: BatchOverrides,
  opts: { formPath: string; batchId?: string },
): void {
  const run = getCliRunOptions();
  const repeat = Math.max(1, overrides.repeat ?? 1);
  const concurrency = Math.min(
    MAX_RUN_CONCURRENCY,
    Math.max(1, overrides.concurrency ?? 1),
  );
  /** CLI `--headed` / headed policy only — YAML `options.headed` does not open a window. */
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
  const assist =
    overrides.assist === false ? "off" : overrides.assist === true ? "on" : "auto";

  const unique = config.options.unique;
  const uniqueLine = unique?.fields?.length
    ? `${unique.scope} · ${unique.fields.join(", ")}`
    : "(none)";

  let dedupe = "off";
  if (overrides.once && overrides.skipDuplicates) dedupe = "once+skip-duplicates";
  else if (overrides.once) dedupe = "once";
  else if (overrides.skipDuplicates) dedupe = "skip-duplicates";

  listing.meta(
    {
      form: config.name,
      path: linkPath(opts.formPath),
      url: linkUrl(config.url),
      steps: String(config.steps.length),
      pools: configHasPools(config) ? "yes" : "no",
      unique: uniqueLine,
      policy: overrides.policy ?? "(none)",
      repeat: String(repeat),
      concurrency: String(concurrency),
      headed: headed ? "yes" : "no",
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
