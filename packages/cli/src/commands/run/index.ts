import type { Command } from "commander";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  loadFormConfig,
  findArtifact,
  listArtifactEntries,
  readBatchManifest,
  readManifest,
  getPolicy,
  resolveBatchOverrides,
  runFormBatch,
  resolveFormPath,
  resolveAuthProfileForUse,
  resolveRunConcurrency,
  MAX_RUN_CONCURRENCY,
  parseDelayMs,
  GformError,
  setDebugEnabled,
  setHostEmit,
} from "@zamdevio/gform-core";
import { logger } from "../../shared/logger/index.js";
import { lookupFromOpts, argvHas } from "../../shared/helpers.js";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkPath } from "../../shared/link/index.js";
import { pickArtifactId } from "../../shared/pick/index.js";
import {
  canPrintLiveProgress,
  createBatchStatusLine,
  formatRunSummaryBody,
} from "../../shared/progress/index.js";
import { createCliRunEmitter } from "../../shared/run/render.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { artifactKindLabel } from "../../shared/constants/index.js";
import {
  formatBatchSummaryBits,
  formatReasonBits,
} from "../../shared/reason.js";
import { style } from "../../shared/style.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { printRunIntro } from "./intro.js";
import { registerRunDeleteCommand } from "./delete.js";
import { renderBatchManifest, renderRunManifest, executeViewArtifact } from "./view.js";
import { preferAskBlockedReason } from "../../shared/confirm.js";
import {
  createPreferAskHost,
  createPreferAskTextHost,
} from "../../shared/prefer-ask.js";
import { pickAuthProfile } from "../auth/pick.js";

export function registerRunCommand(program: Command): void {
  const run = program.command("run").description("Execute a form, or inspect past runs");

  run
    .command("list")
    .description("List past runs/batches from artifacts + history")
    .option("--form <name>", "Filter by form name")
    .option("--policy <name>", "Filter by policy")
    .option(
      "--status <status>",
      "success|failed|skipped|finished|cancelled|running",
    )
    .option("--json", "JSON output", false)
    .action(
      (opts: {
        form?: string;
        policy?: string;
        status?: string;
        json: boolean;
      }) => {
        const timer = attachWallTimer();
        try {
        const runOpts = getCliRunOptions();
        const entries = listArtifactEntries().filter((e) => {
          if (opts.form && e.form !== opts.form) return false;
          if (opts.policy && e.policy !== opts.policy) return false;
          if (opts.status && e.status !== opts.status) return false;
          return true;
        });
        if (opts.json || runOpts.json) {
          const pretty = runOpts.jsonPretty !== false;
          console.log(pretty ? JSON.stringify(entries, null, 2) : JSON.stringify(entries));
          return;
        }
        if (!entries.length) {
          logger.warn("No artifacts yet.");
          listing.footer("run list", "ok", timer.elapsedMs());
          return;
        }
        const slice = applyListPolicy(entries, listPolicyFromRun(runOpts));
        listing.meta({
          runs: String(entries.length),
          shown: slice.truncated
            ? `${slice.shown.length}/${slice.total}`
            : String(slice.total),
        });
        listing.blank();
        listing.section("Artifacts");
        for (const e of slice.shown) {
          const statusColor =
            e.status === "success" || e.status === "finished"
              ? style.ok
              : e.status === "failed"
                ? style.err
                : style.warn;
          const modeBits = [
            e.kind === "batch" && e.repeat != null
              ? `repeat=${e.repeat}`
              : null,
            e.kind === "batch" && e.concurrency != null
              ? `concurrency=${e.concurrency}`
              : null,
            e.kind === "run" && e.runIndex != null && e.totalRuns != null
              ? `idx=${e.runIndex}/${e.totalRuns}`
              : null,
            e.headed === true ? "headed" : e.headed === false ? "headless" : null,
            e.auth === true ? "auth" : null,
            e.variantMode ? `variant=${e.variantMode}` : null,
            e.durationMs != null ? `${e.durationMs}ms` : null,
            e.hasConfig ? "config" : null,
            existsSync(join(e.path, "content")) ? "content" : null,
          ].filter(Boolean);
          const bits = [
            style.dim(artifactKindLabel(e.kind)),
            `form=${style.white(e.form ?? "?")}`,
            e.policy ? `policy=${style.accent(e.policy)}` : null,
            `status=${statusColor(e.status ?? "?")}`,
            e.kind === "batch" && e.summary
              ? formatBatchSummaryBits(e.summary)
              : null,
            e.submit ? `submit=${style.white(e.submit)}` : null,
            formatReasonBits(e.reason, e.message),
            ...modeBits.map((b) => style.dim(String(b))),
          ].filter(Boolean);
          listing.bullet(`${style.bold(e.id)}`);
          listing.detail(bits.join(` ${style.dim("·")} `));
          listing.detail(linkPath(e.path));
        }
        listing.moreHidden(slice);
        listing.footer("run list", "ok", timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );

  run
    .command("view")
    .description("View manifest (+ log tail) for a run/batch id")
    .argument("[id]", "Artifact id or prefix (TTY picker if omitted)")
    .option("--json", "Raw JSON only", false)
    .option(
      "-v, --verbose",
      "For batches: expand each child run with full metadata",
      false,
    )
    .action(
      async (id: string | undefined, opts: { json: boolean; verbose: boolean }) => {
        const timer = attachWallTimer();
        try {
          const resolved =
            id?.trim() ||
            (await pickArtifactId({
              usage:
                "Pass an artifact id (non-interactive). Example: gform run view <id>",
            }));
          executeViewArtifact(resolved, {
            json: opts.json,
            verbose: opts.verbose,
            footerOp: "run view",
          });
        } finally {
          timer.dispose();
        }
      },
    );

  registerRunDeleteCommand(run);

  run
    .command("last")
    .description("Show the most recent run/batch")
    .option("--json", "Raw JSON only", false)
    .option(
      "-v, --verbose",
      "For batches: expand each child run with full metadata",
      false,
    )
    .action((opts: { json: boolean; verbose: boolean }) => {
      const started = Date.now();
      const runOpts = getCliRunOptions();
      const entries = listArtifactEntries();
      if (!entries.length) {
        logger.warn("No artifacts yet.");
        return;
      }
      const entry = entries[0]!;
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
          verbose: opts.verbose,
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
      renderRunManifest(manifest, { path: entry.path, startedMs: started });
    });

  run
    .argument("[form]", "Form name or YAML path")
    .option("--policy <name>", "Named preset: safe | demo | load | watch")
    .option("--forms-dir <dir>", "Override forms library root for name lookup")
    .option("--headed", "Show browser window (default is headless; -H)", false)
    .option("--auth", "Load Google session (active, picker, or first)", false)
    .option("--profile <name>", "Auth profile for this run (implies --auth)")
    .option(
      "--keep-open",
      "Leave browser open when finished (headed only; -ko)",
      false,
    )
    .option("--repeat <n>", "Run N times")
    .option(
      "--delay <duration>",
      "Delay between sequential repeats (e.g. 2s, 500ms, 1m; bare number = seconds)",
    )
    .option("--concurrency <n>", `Parallel workers (max ${MAX_RUN_CONCURRENCY})`)
    .option("--once", "Skip if identical payload already succeeded", false)
    .option("--skip-duplicates", "Skip resolved fingerprints already succeeded", false)
    .option("--continue-on-error", "Keep repeating after failures", false)
    .option("--strict", "Abort when invisible captcha / file-upload flags are on", false)
    .option(
      "--no-assist",
      "Never pause for human on soft walls (captcha/login/validation)",
    )
    .option(
      "--prefer-ask",
      "Ask at file rematch / login / browser / soft-wall forks (headed + TTY; -pa)",
      false,
    )
    .option("--skip-inspect", "Skip preflight metadata inspect", false)
    .option("--variant-mode <mode>", "rotate|random|zip")
    .option(
      "--trace",
      "Save a screenshot for EVERY step (default: only failed steps)",
      false,
    )
    .option(
      "--pw-trace",
      "Record Playwright trace.zip into the run artifact dir (open with playwright show-trace)",
      false,
    )
    .option(
      "--no-live",
      "Print-and-go logs (disable live worker panel on TTY)",
    )
    .action(
      async (
        form: string | undefined,
        opts: {
          policy?: string;
          formsDir?: string;
          headed: boolean;
          auth: boolean;
          profile?: string;
          keepOpen: boolean;
          repeat?: string;
          delay?: string;
          concurrency?: string;
          once: boolean;
          skipDuplicates: boolean;
          continueOnError: boolean;
          strict: boolean;
          /** Commander `--no-assist` → `assist` (default true). */
          assist: boolean;
          preferAsk: boolean;
          skipInspect: boolean;
          variantMode?: string;
          trace: boolean;
          pwTrace: boolean;
          /** Commander `--no-live` → `live` (default true). */
          live: boolean;
        },
      ) => {
        if (!form) {
          run.outputHelp();
          return;
        }

        if (opts.preferAsk) {
          const blocked = preferAskBlockedReason();
          if (blocked) {
            logger.warn(
              `prefer-ask (-pa) needs an interactive TTY — ${blocked}.`,
            );
            throw new GformError(
              `Refusing to run: -pa / --prefer-ask requires an interactive TTY (${blocked}). Re-run without -pa, or use a real terminal without --json/--silent.`,
              { reasonCode: "error" },
            );
          }
        }

        const started = Date.now();
        const runOpts = getCliRunOptions();
        if (runOpts.debug) setDebugEnabled(true);

        const formPath = resolveFormPath(form, lookupFromOpts(opts));
        const config = loadFormConfig(form, lookupFromOpts(opts));
        let policy;
        try {
          policy = opts.policy ? getPolicy(opts.policy) : undefined;
        } catch (error) {
          throw new GformError(error instanceof Error ? error.message : String(error));
        }
        if (policy) logger.info(`Using policy: ${policy.name} — ${policy.description}`);

        const headed = argvHas("--headed") ? true : undefined;

        const repeat = opts.repeat ? Number.parseInt(opts.repeat, 10) : undefined;
        const concurrency = opts.concurrency
          ? Number.parseInt(opts.concurrency, 10)
          : undefined;
        if (opts.repeat && (!Number.isFinite(repeat) || (repeat ?? 0) < 1)) {
          throw new GformError(`Invalid --repeat: ${opts.repeat}`);
        }
        if (
          opts.concurrency &&
          (!Number.isFinite(concurrency) || (concurrency ?? 0) < 1)
        ) {
          throw new GformError(`Invalid --concurrency: ${opts.concurrency}`);
        }
        if (opts.delay) {
          try {
            parseDelayMs(opts.delay);
          } catch (error) {
            throw new GformError(
              error instanceof Error ? error.message : String(error),
            );
          }
        }

        let variantMode: "rotate" | "random" | "zip" | undefined;
        if (opts.variantMode) {
          if (
            opts.variantMode !== "rotate" &&
            opts.variantMode !== "random" &&
            opts.variantMode !== "zip"
          ) {
            throw new GformError(`Invalid --variant-mode: ${opts.variantMode}`);
          }
          variantMode = opts.variantMode;
        }

        const wantAuth = opts.auth || Boolean(opts.profile);
        let authProfile = opts.profile?.trim();
        if (wantAuth) {
          const resolved = await resolveAuthProfileForUse({
            profile: authProfile,
            whenUnresolved: (profiles) =>
              pickAuthProfile(profiles, "Select auth profile for this run"),
          });
          authProfile = resolved.profile;
        }

        const wantPreferAsk = Boolean(opts.preferAsk);
        const wantKeepOpen = Boolean(opts.keepOpen) || argvHas("--keep-open");

        const { overrides: merged, sources } = resolveBatchOverrides({
          policy,
          cli: {
            headed,
            keepOpen: opts.keepOpen,
            auth: wantAuth,
            authProfile,
            repeat,
            delay: opts.delay,
            concurrency,
            once: opts.once,
            skipDuplicates: opts.skipDuplicates,
            continueOnError: opts.continueOnError,
            strict: opts.strict,
            assist: opts.assist === false ? false : undefined,
            preferAsk: wantPreferAsk || undefined,
            onPreferAsk: wantPreferAsk ? createPreferAskHost() : undefined,
            onPreferAskText: wantPreferAsk
              ? createPreferAskTextHost()
              : undefined,
            skipInspect: opts.skipInspect,
            variantMode,
            trace: opts.trace,
            pwTrace: opts.pwTrace,
            debug: runOpts.debug,
            policy: policy?.name,
            configPath: formPath,
          },
          explicit: {
            headed: argvHas("--headed"),
            keepOpen: argvHas("--keep-open"),
            repeat: argvHas("--repeat"),
            delay: argvHas("--delay"),
            concurrency: argvHas("--concurrency"),
            once: argvHas("--once"),
            skipDuplicates: argvHas("--skip-duplicates"),
            continueOnError: argvHas("--continue-on-error"),
            strict: argvHas("--strict"),
            assist: argvHas("--no-assist"),
            preferAsk: argvHas("--prefer-ask") || argvHas("-pa"),
            variantMode: argvHas("--variant-mode"),
          },
          form: {
            headed: config.options.headed,
            repeat: config.options.repeat,
          },
        });

        const effectiveHeaded = Boolean(merged.headed);
        if (wantPreferAsk && !effectiveHeaded) {
          logger.warn(
            "prefer-ask (-pa) needs headed mode — ignored for this run. Re-run with --headed / -H (or a headed policy like demo|watch).",
          );
          merged.preferAsk = undefined;
          merged.onPreferAsk = undefined;
          merged.onPreferAskText = undefined;
        }
        if (wantKeepOpen && !effectiveHeaded) {
          logger.warn(
            "keep-open (-ko) needs headed mode — ignored for this run. Re-run with --headed / -H (or a headed policy like demo|watch).",
          );
          merged.keepOpen = undefined;
        }

        logger.debug(`effective run opts=${JSON.stringify(merged)}`);

        const effectiveRepeat = Math.max(1, merged.repeat ?? 1);
        const resolvedConcurrency = resolveRunConcurrency({
          requested: merged.concurrency ?? 1,
          repeat: effectiveRepeat,
        });
        for (const w of resolvedConcurrency.warnings) logger.warn(w);

        const batchOverrides = {
          ...merged,
          repeat: effectiveRepeat,
          concurrency: resolvedConcurrency.concurrency,
        };
        printRunIntro(config, batchOverrides, {
          formPath,
          sources,
        });

        // Commander `--no-live` → opts.live === false (default live=true).
        const wantLive = canPrintLiveProgress(runOpts, {
          noLive: opts.live === false,
        });
        const statusLine = createBatchStatusLine({
          form: config.name,
          total: effectiveRepeat,
          concurrency: resolvedConcurrency.concurrency,
          enabled: wantLive,
          top: runOpts.top,
          full: runOpts.full,
        });
        const baseEmit = runOpts.json ? undefined : createCliRunEmitter(runOpts);
        if (wantLive && baseEmit) {
          setHostEmit(statusLine.wrap(baseEmit));
        }

        let status: "ok" | "fail" | "error" = "ok";
        try {
          const result = await runFormBatch(config, batchOverrides);
          // Clear bar before CLI stdout logs / footer (they bypass the emit wrap).
          statusLine.done();
          if (wantLive) {
            setHostEmit(baseEmit);
            // Core summary is hushes in live — print the slick line here.
            const summary = formatRunSummaryBody({
              form: config.name,
              total: effectiveRepeat,
              success: result.success,
              failed: result.failed,
              skipped: result.skipped,
              aborted: result.aborted,
              variantMode: batchOverrides.variantMode,
              durationMs: result.durationMs,
            });
            if (result.cancelledBySignal) logger.warn(summary);
            else logger.success(summary);
          }
          if (result.cancelledBySignal || result.aborted > 0) status = "fail";
          else if (result.failed > 0) status = "fail";
          // Keep-open Ctrl+C must not leave a SIGINT shell status after a good run.
          if (status === "ok") process.exitCode = 0;
          else if (process.exitCode == null || process.exitCode === 0) {
            process.exitCode = 1;
          }
          const viewId = result.batchId ?? result.artifactId ?? result.runId;
          if (viewId) {
            logger.info(`id  ${viewId}`);
            logger.info(`→   gform run view ${viewId}`);
          }
          listing.footer("run", status, result.durationMs);
        } catch (error) {
          statusLine.done();
          if (wantLive) {
            setHostEmit(baseEmit);
          }
          const msg =
            error instanceof Error ? error.message : String(error);
          // One operator-facing error block, then footer last (no rethrow).
          logger.err(msg.split("\n")[0] ?? msg);
          for (const line of msg.split("\n").slice(1)) {
            if (line.trim()) logger.notice(line.trim());
          }
          process.exitCode = 1;
          listing.footer("run", "error", Date.now() - started);
        } finally {
          statusLine.done();
          if (wantLive) {
            setHostEmit(baseEmit);
          }
        }
      },
    );
}
