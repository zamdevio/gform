import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BatchManifest, RunManifest } from "@zamdevio/gform-core";
import {
  findArtifact,
  formatAnswersBlock,
  GformError,
  homogeneousChildReason,
  readBatchManifest,
  readManifest,
} from "@zamdevio/gform-core";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkPath, linkUrl } from "../../shared/link/index.js";
import {
  formatBatchSummaryBits,
  formatReasonBits,
  styleReason,
} from "../../shared/reason.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";

function statusStyle(status: string): string {
  if (status === "success" || status === "finished") return style.ok(status);
  if (status === "failed") return style.err(status);
  if (status === "cancelled") return style.warn(status);
  if (status === "skipped" || status === "running") return style.warn(status);
  return style.white(status);
}

function yn(v: boolean | undefined): string | undefined {
  if (v == null) return undefined;
  return v ? style.ok("yes") : style.dim("no");
}

export function renderRunManifest(
  manifest: RunManifest,
  opts: {
    path: string;
    startedMs: number;
    logTail?: boolean;
    nested?: boolean;
    footerOp?: string;
  },
): void {
  const run = getCliRunOptions();
  const eff = manifest.effective ?? {};
  listing.meta(
    {
      runId: style.bold(manifest.runId),
      batch: manifest.batchId ? style.bold(manifest.batchId) : undefined,
      form: style.bold(style.white(manifest.form)),
      url: manifest.url ? linkUrl(manifest.url) : undefined,
      policy: manifest.policy ? style.accent(manifest.policy) : undefined,
      status: statusStyle(manifest.status),
      reason: manifest.reason ? styleReason(manifest.reason) : undefined,
      submit: manifest.submit?.outcome
        ? statusStyle(manifest.submit.outcome)
        : undefined,
      index:
        manifest.runIndex != null && manifest.totalRuns != null
          ? style.white(`${manifest.runIndex}/${manifest.totalRuns}`)
          : undefined,
      headed: yn(typeof eff.headed === "boolean" ? eff.headed : undefined),
      auth: yn(typeof eff.auth === "boolean" ? eff.auth : undefined),
      variant:
        typeof eff.variantMode === "string"
          ? style.accent(eff.variantMode)
          : undefined,
      started: manifest.startedAt,
      finished: manifest.finishedAt,
      duration:
        manifest.durationMs != null ? `${manifest.durationMs}ms` : undefined,
      config: manifest.config?.path ? linkPath(manifest.config.path) : undefined,
      path: linkPath(opts.path),
    },
    run,
  );

  const uniqueEff = eff.unique as
    | { scope?: string; fields?: string[] }
    | undefined;
  const tagsEff = Array.isArray(eff.tags) ? (eff.tags as string[]) : undefined;
  if (uniqueEff?.fields?.length || tagsEff?.length) {
    listing.blank(run);
    listing.section("Config", run);
    if (uniqueEff?.fields?.length) {
      listing.bullet(
        `unique  ${style.accent(String(uniqueEff.scope ?? "history"))} · ${uniqueEff.fields.join(", ")}`,
        run,
      );
    }
    if (tagsEff?.length) {
      listing.bullet(`tags  ${style.accent(tagsEff.join(", "))}`, run);
    }
    if (typeof eff.variantMode === "string") {
      listing.bullet(`variant  ${style.accent(String(eff.variantMode))}`, run);
    }
  }

  if (manifest.content?.length) {
    listing.blank(run);
    listing.section("Content", run);
    for (const c of manifest.content) {
      const bits = [
        style.accent(c.status),
        c.mime ? style.dim(c.mime) : undefined,
        c.accept?.length ? style.dim(`accept [${c.accept.join(", ")}]`) : undefined,
        c.path ? linkPath(join(opts.path, c.path)) : undefined,
        c.bytes ? style.dim(`${c.bytes}B`) : undefined,
      ].filter(Boolean);
      listing.bullet(
        `${style.white(c.question)}  ${style.dim("·")}  ${bits.join(` ${style.dim("·")} `)}`,
        run,
      );
    }
  }

  if (manifest.error) {
    listing.blank(run);
    listing.section("Error", run);
    listing.bullet(style.err(manifest.error), run);
  }
  if (manifest.reason || manifest.message) {
    listing.blank(run);
    listing.section("Reason", run);
    listing.bullet(
      formatReasonBits(manifest.reason, manifest.message) ??
        style.dim("(none)"),
      run,
    );
  }

  if (manifest.answers?.length) {
    listing.blank(run);
    listing.section("Answers", run);
    const human = formatAnswersBlock(manifest.answers, manifest.submit);
    if (human) {
      for (const line of human.split("\n")) {
        const t = line.trim();
        if (!t || /^answers\b/i.test(t)) continue;
        listing.bullet(t.replace(/^[-*]\s*/, ""), run);
      }
    } else {
      for (const a of manifest.answers) {
        const val = a.value ?? (a.values ? a.values.join(", ") : "") ?? "";
        listing.bullet(
          `${style.accent(a.action)} ${a.question ? style.white(a.question) : ""} ${val ? style.dim("→") + " " + val : ""}`.trim(),
          run,
        );
      }
    }
  }

  if (manifest.submit) {
    listing.blank(run);
    listing.section("Submit", run);
    listing.bullet(
      [
        `outcome=${statusStyle(manifest.submit.outcome)}`,
        manifest.submit.evidence ? `evidence=${manifest.submit.evidence}` : null,
        manifest.submit.url ? `url=${linkUrl(manifest.submit.url)}` : null,
      ]
        .filter(Boolean)
        .join(` ${style.dim("·")} `),
      run,
    );
  }

  if (opts.logTail !== false && !opts.nested) {
    const logPath = join(opts.path, "run.log");
    if (existsSync(logPath)) {
      const lines = readFileSync(logPath, "utf8").trim().split("\n").filter(Boolean);
      const n = run.full ? lines.length : Math.min(run.top, 40);
      const shown = lines.slice(-n);
      listing.blank(run);
      listing.section(`Log (last ${shown.length})`, run);
      for (const line of shown) {
        listing.detail(line, run);
      }
    }
  }

  if (!opts.nested) {
    listing.footer(opts.footerOp ?? "run show", "ok", Date.now() - opts.startedMs, run);
  }
}

export function renderBatchManifest(
  batch: BatchManifest,
  opts: { path: string; startedMs: number; verbose?: boolean; footerOp?: string },
): void {
  const run = getCliRunOptions();
  const homo = homogeneousChildReason(batch);
  listing.meta(
    {
      batchId: style.bold(batch.batchId),
      form: style.bold(style.white(batch.form)),
      policy: batch.policy ? style.accent(batch.policy) : undefined,
      status: statusStyle(
        batch.status ?? (batch.finishedAt ? "finished" : "running"),
      ),
      rollup: batch.summary ? formatBatchSummaryBits(batch.summary) : undefined,
      reason: homo.reason ? styleReason(homo.reason) : undefined,
      repeat: String(batch.repeat),
      concurrency: String(batch.concurrency),
      started: batch.startedAt,
      finished: batch.finishedAt,
      success: batch.summary ? style.ok(String(batch.summary.success)) : undefined,
      failed: batch.summary
        ? batch.summary.failed > 0
          ? style.err(String(batch.summary.failed))
          : style.white(String(batch.summary.failed))
        : undefined,
      skipped: batch.summary ? String(batch.summary.skipped) : undefined,
      cancelled:
        batch.summary?.cancelled != null
          ? String(batch.summary.cancelled)
          : undefined,
      config: batch.config?.path ? linkPath(batch.config.path) : undefined,
      path: linkPath(opts.path),
    },
    run,
  );

  if (homo.message) {
    listing.blank(run);
    listing.section("Reason", run);
    listing.bullet(
      formatReasonBits(homo.reason, homo.message) ?? style.dim(homo.message),
      run,
    );
  }

  if (batch.children.length) {
    listing.blank(run);
    listing.section(opts.verbose ? "Runs (verbose)" : "Children", run);
    const slice = applyListPolicy(batch.children, listPolicyFromRun(run));
    for (const child of slice.shown) {
      listing.bullet(
        [
          style.bold(child.runId),
          statusStyle(child.status),
          formatReasonBits(child.reason, child.message),
        ]
          .filter(Boolean)
          .join("  "),
        run,
      );
      listing.detail(linkPath(child.dir), run);
      if (opts.verbose) {
        const childManifest = readManifest(child.dir);
        if (childManifest) {
          listing.blank(run);
          renderRunManifest(childManifest, {
            path: child.dir,
            startedMs: opts.startedMs,
            logTail: false,
            nested: true,
          });
          listing.blank(run);
        }
      }
    }
    listing.moreHidden(slice, run);
  }

  listing.footer(opts.footerOp ?? "run show", "ok", Date.now() - opts.startedMs, run);
}

/** `run show` / `run sh` / `run last` artifact browse. */
export function executeShowArtifact(
  id: string,
  opts: { json?: boolean; verbose?: boolean; footerOp?: string } = {},
): void {
  const started = Date.now();
  const runOpts = getCliRunOptions();
  const footerOp = opts.footerOp ?? "show";
  const entry = findArtifact(id);
  if (!entry) {
    throw new GformError(`Artifact not found: ${id}`);
  }
  if (entry.kind === "batch") {
    const batch = readBatchManifest(entry.path);
    if (!batch) throw new GformError(`Batch manifest missing: ${entry.path}`);
    if (opts.json || runOpts.json) {
      console.log(
        runOpts.jsonPretty !== false
          ? JSON.stringify(batch, null, 2)
          : JSON.stringify(batch),
      );
      return;
    }
    renderBatchManifest(batch, {
      path: entry.path,
      startedMs: started,
      verbose: Boolean(opts.verbose),
      footerOp,
    });
    return;
  }
  const manifest = readManifest(entry.path);
  if (!manifest) throw new GformError(`Run manifest missing: ${entry.path}`);
  if (opts.json || runOpts.json) {
    console.log(
      runOpts.jsonPretty !== false
        ? JSON.stringify(manifest, null, 2)
        : JSON.stringify(manifest),
    );
    return;
  }
  renderRunManifest(manifest, {
    path: entry.path,
    startedMs: started,
    footerOp,
  });
}
