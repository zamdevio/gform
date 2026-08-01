import type { Command } from "commander";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { listResolvableForms, loadFormConfig, interactiveGoogleLogin, formatInspection, inspectFormUrl, findArtifact, listArtifactEntries, readBatchManifest, readManifest, formatAnswersBlock, readHistory, addFormToLibrary, cleanArtifacts, cleanAuth, cleanHistory, cleanPreview, deleteAllLibraryForms, deleteLibraryForm, previewLibraryForms, renameForm, verifyForm, formatPolicyFlags, getPolicy, listPolicies, mergePolicyWithCli, initFormFromUrl, runFormBatch, configHasPools, defaultAuthPath, formsLibraryDir, getGformHome, GformError, setDebugEnabled } from "@zamdevio/gform-core";
import { logger } from "../../shared/logger/index.js";
import { editForm } from "../../edit/index.js";
import { lookupFromOpts, argvHas } from "../../shared/helpers.js";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";

export function registerRunCommand(program: Command): void {
  const run = program.command("run").description("Execute a form, or inspect past runs");

  run
    .command("list")
    .description("List past runs/batches from artifacts + history")
    .option("--form <name>", "Filter by form name")
    .option("--policy <name>", "Filter by policy")
    .option("--status <status>", "success|failed|skipped|finished")
    .option("--json", "JSON output", false)
    .action(
      (opts: {
        form?: string;
        policy?: string;
        status?: string;
        json: boolean;
      }) => {
        const started = Date.now();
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
          const bits = [
            style.dim(e.kind),
            `form=${style.white(e.form ?? "?")}`,
            e.policy ? `policy=${style.accent(e.policy)}` : null,
            `status=${statusColor(e.status ?? "?")}`,
            e.submit ? `submit=${style.white(e.submit)}` : null,
          ].filter(Boolean);
          listing.bullet(`${style.bold(e.id)}`);
          listing.detail(bits.join(` ${style.dim("·")} `));
        }
        listing.moreHidden(slice);
        listing.footer("run list", "ok", Date.now() - started);
      },
    );

  run
    .command("show")
    .description("Show manifest (+ log tail) for a run/batch id")
    .argument("<id>", "Artifact id or prefix")
    .option("--json", "Raw JSON only", false)
    .action((id: string, opts: { json: boolean }) => {
      const entry = findArtifact(id);
      if (!entry) {
        throw new GformError(`Artifact not found: ${id}`);
      }
      console.log(`path: ${entry.path}`);
      if (entry.kind === "batch") {
        const batch = readBatchManifest(entry.path);
        console.log(JSON.stringify(batch, null, 2));
        return;
      }
      const manifest = readManifest(entry.path);
      if (opts.json) {
        console.log(JSON.stringify(manifest, null, 2));
        return;
      }
      if (manifest) {
        const human = formatAnswersBlock(manifest.answers, manifest.submit);
        if (human) {
          console.log(human);
          console.log("");
        }
        console.log(JSON.stringify(manifest, null, 2));
      }
      const logPath = join(entry.path, "run.log");
      if (existsSync(logPath)) {
        const lines = readFileSync(logPath, "utf8").trim().split("\n");
        console.log("\n--- run.log (last 40) ---");
        console.log(lines.slice(-40).join("\n"));
      }
    });

  run
    .command("last")
    .description("Show the most recent run/batch")
    .option("--json", "Raw JSON only", false)
    .action((opts: { json: boolean }) => {
      const entries = listArtifactEntries();
      if (!entries.length) {
        logger.warn("No artifacts yet.");
        return;
      }
      const entry = entries[0]!;
      console.log(`${entry.id}\t${entry.kind}\t${entry.path}`);
      if (entry.kind === "batch") {
        console.log(JSON.stringify(readBatchManifest(entry.path), null, 2));
      } else {
        const manifest = readManifest(entry.path);
        if (!opts.json && manifest) {
          const human = formatAnswersBlock(manifest.answers, manifest.submit);
          if (human) {
            console.log(human);
            console.log("");
          }
        }
        console.log(JSON.stringify(manifest, null, 2));
      }
    });

  run
    .argument("[form]", "Form name or YAML path")
    .option("--policy <name>", "Named preset: safe | demo | load | watch")
    .option("--forms-dir <dir>", "Override forms library root for name lookup")
    .option("--headed", "Show browser (watch only)", false)
    .option("--headless", "No browser window", false)
    .option("--auth", "Load saved Google session", false)
    .option("--auth-path <file>", "Session file (default: $GFORM_HOME/auth/google.json)")
    .option("--keep-open", "Leave browser open when finished", false)
    .option("--repeat <n>", "Run N times")
    .option("--delay <duration>", "Delay between sequential repeats (e.g. 2s)")
    .option("--concurrency <n>", "Parallel workers (max 5)")
    .option("--once", "Skip if identical payload already succeeded", false)
    .option("--skip-duplicates", "Skip resolved fingerprints already succeeded", false)
    .option("--continue-on-error", "Keep repeating after failures", false)
    .option("--strict", "Abort when invisible captcha / file-upload flags are on", false)
    .option(
      "--no-assist",
      "Never pause for human on soft walls (captcha/login/validation)",
      false,
    )
    .option("--skip-inspect", "Skip preflight metadata inspect", false)
    .option("--variant-mode <mode>", "rotate|random")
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
    .option("--debug", "God-tier developer diagnostics", false)
    .action(
      async (
        form: string | undefined,
        opts: {
          policy?: string;
          formsDir?: string;
          headed: boolean;
          headless: boolean;
          auth: boolean;
          authPath?: string;
          keepOpen: boolean;
          repeat?: string;
          delay?: string;
          concurrency?: string;
          once: boolean;
          skipDuplicates: boolean;
          continueOnError: boolean;
          strict: boolean;
          noAssist: boolean;
          skipInspect: boolean;
          variantMode?: string;
          trace: boolean;
          pwTrace: boolean;
          debug: boolean;
        },
      ) => {
        if (!form) {
          logger.info("Usage: gform run <form> [options]");
          logger.info("       gform run list|show|last");
          return;
        }
        if (opts.debug || argvHas("--debug")) setDebugEnabled(true);

        const config = loadFormConfig(form, lookupFromOpts(opts));
        let policy;
        try {
          policy = opts.policy ? getPolicy(opts.policy) : undefined;
        } catch (error) {
          throw new GformError(error instanceof Error ? error.message : String(error));
        }
        if (policy) logger.info(`Using policy: ${policy.name} — ${policy.description}`);

        let headed: boolean | undefined;
        if (argvHas("--headed")) headed = true;
        if (argvHas("--headless")) headed = false;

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

        let variantMode: "rotate" | "random" | undefined;
        if (opts.variantMode) {
          if (opts.variantMode !== "rotate" && opts.variantMode !== "random") {
            throw new GformError(`Invalid --variant-mode: ${opts.variantMode}`);
          }
          variantMode = opts.variantMode;
        }

        const merged = mergePolicyWithCli(
          policy,
          {
            headed,
            keepOpen: opts.keepOpen,
            auth: opts.auth,
            authPath: opts.authPath ?? defaultAuthPath(),
            repeat,
            delay: opts.delay,
            concurrency,
            once: opts.once,
            skipDuplicates: opts.skipDuplicates,
            continueOnError: opts.continueOnError,
            strict: opts.strict,
            assist: opts.noAssist ? false : undefined,
            skipInspect: opts.skipInspect,
            variantMode,
            trace: opts.trace,
            pwTrace: opts.pwTrace,
            debug: opts.debug || argvHas("--debug"),
            policy: policy?.name,
          },
          {
            headed: argvHas("--headed") || argvHas("--headless"),
            keepOpen: argvHas("--keep-open"),
            repeat: argvHas("--repeat"),
            delay: argvHas("--delay"),
            concurrency: argvHas("--concurrency"),
            once: argvHas("--once"),
            skipDuplicates: argvHas("--skip-duplicates"),
            continueOnError: argvHas("--continue-on-error"),
            strict: argvHas("--strict"),
            assist: argvHas("--no-assist"),
            variantMode: argvHas("--variant-mode"),
          },
        );

        logger.debug(`effective run opts=${JSON.stringify(merged)}`);

        await runFormBatch(config, {
          ...merged,
          repeat: merged.repeat ?? 1,
          concurrency: merged.concurrency ?? 1,
        });
      },
    );

}
