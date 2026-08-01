import { Command } from "commander";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  listResolvableForms,
  loadFormConfig,
  type LookupOptions,
} from "./config/load.js";
import { interactiveGoogleLogin } from "./engine/browser.js";
import { formatInspection, inspectFormUrl } from "./engine/inspect.js";
import {
  findArtifact,
  listArtifactEntries,
  readBatchManifest,
  readManifest,
} from "./engine/artifacts.js";
import { formatAnswersBlock } from "./engine/answers.js";
import { readHistory } from "./engine/history.js";
import {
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
} from "./engine/library.js";
import {
  formatPolicyFlags,
  getPolicy,
  listPolicies,
  mergePolicyWithCli,
} from "./engine/policies.js";
import { initFormFromUrl } from "./engine/init.js";
import { editForm } from "./engine/edit.js";
import { runFormBatch } from "./engine/runner.js";
import { configHasPools } from "./engine/variants.js";
import {
  defaultAuthPath,
  ensureGformLayout,
  formsLibraryDir,
  getGformHome,
} from "./paths/home.js";
import { GformError } from "./utils/errors.js";
import { logger, setDebugEnabled } from "./utils/logger.js";

function lookupFromOpts(opts: { formsDir?: string }): LookupOptions {
  return { formsDir: opts.formsDir };
}

function argvHas(flag: string): boolean {
  const joined = ` ${process.argv.join(" ")} `;
  return joined.includes(` ${flag} `) || joined.includes(` ${flag}=`);
}

function bootstrap(): void {
  ensureGformLayout();
}

export async function runCli(argv = process.argv): Promise<void> {
  bootstrap();

  const program = new Command();
  program
    .name("gform")
    .description("Portable Google Forms automation CLI")
    .version("1.0.0")
    .option("--debug", "God-tier developer diagnostics on stderr + run.log", false)
    .hook("preAction", (thisCommand) => {
      const opts = thisCommand.optsWithGlobals?.() ?? thisCommand.opts();
      if (opts.debug || argvHas("--debug")) setDebugEnabled(true);
      logger.debug(`GFORM_HOME=${getGformHome()}`);
    });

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

  program
    .command("policies")
    .description("List named run policy presets")
    .option("--json", "JSON output", false)
    .action((opts: { json: boolean }) => {
      const policies = listPolicies();
      if (opts.json) {
        console.log(JSON.stringify(policies, null, 2));
        return;
      }
      for (const policy of policies) {
        const d = policy.defaults;
        console.log(
          `${policy.name}\t${policy.description}\trepeat=${d.repeat ?? 1} concurrency=${d.concurrency ?? 1}`,
        );
      }
      console.log("\nUsage: gform run <form> --policy load");
    });

  program
    .command("inspect")
    .description("Fetch public form metadata + risk flags")
    .argument("<target>", "Form name, YAML path, or Google Form URL")
    .option("--forms-dir <dir>", "Override forms library root")
    .option("--json", "JSON output", false)
    .action(async (target: string, opts: { formsDir?: string; json: boolean }) => {
      const url = /^https?:\/\//i.test(target)
        ? target
        : loadFormConfig(target, lookupFromOpts(opts)).url;
      const inspection = await inspectFormUrl(url);
      if (opts.json) console.log(JSON.stringify(inspection, null, 2));
      else console.log(formatInspection(inspection));
    });

  program
    .command("init")
    .description("Scaffold a form YAML from a public Google Form URL")
    .argument("<url>", "Google Forms viewform URL")
    .option("--name <name>", "Form name (default: form title)")
    .option("--out <path>", "Write YAML here (default: $GFORM_HOME/forms/<name>.yaml)")
    .option("--cwd", `Also write ./forms/<name>.yaml`, false)
    .option("--force", "Overwrite existing file", false)
    .action(
      async (
        url: string,
        opts: { name?: string; out?: string; cwd: boolean; force: boolean },
      ) => {
        const result = await initFormFromUrl({
          url,
          name: opts.name,
          outPath: opts.out,
          force: opts.force,
        });
        logger.success(`Wrote ${result.path}`);
        logger.info(
          `${result.inspection.questionCount} question(s) · review placeholders before run`,
        );

        if (opts.cwd) {
          const local = await initFormFromUrl({
            url,
            name: result.name,
            outPath: join(process.cwd(), "forms", `${result.name}.yaml`),
            force: opts.force,
          });
          logger.success(`Also wrote ${local.path}`);
        }

        if (!opts.out && !opts.cwd) {
          logger.info(`Library: ${formsLibraryDir()}`);
        }
      },
    );

  program
    .command("add")
    .description("Validate and install a form YAML into the global library")
    .argument("<source>", "Form name or path to YAML")
    .option("--save-as <name>", "Library basename to save as")
    .option("--force", "Overwrite existing library form", false)
    .option("--forms-dir <dir>", "Override forms lookup root for source name")
    .action(
      (source: string, opts: { saveAs?: string; force: boolean; formsDir?: string }) => {
        const result = addFormToLibrary({
          source,
          saveAs: opts.saveAs,
          force: opts.force,
          lookup: lookupFromOpts(opts),
        });
        logger.success(`Added ${result.name} → ${result.path}`);
      },
    );

  program
    .command("rename")
    .description("Rename a form YAML in the library and cwd ./forms twin (if any)")
    .argument("<from>", "Current form name")
    .argument("<to>", "New form name")
    .option("--force", "Overwrite destination if it exists", false)
    .action((from: string, to: string, opts: { force: boolean }) => {
      const result = renameForm({ from, to, force: opts.force });
      logger.success(`Renamed ${result.from} → ${result.to}`);
      for (const path of result.renamed) {
        console.log(`  ${path}`);
      }
    });

  program
    .command("edit")
    .description("Open a form YAML in an editor, or interactively update answers")
    .argument("<form>", "Form name or YAML path")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .option("--editor <bin>", "Editor binary (cursor|code|nano|vim|…); else $EDITOR")
    .option("--ask", "Interactively update answer fields", false)
    .option("--print", "Print resolved path only", false)
    .action(
      async (
        form: string,
        opts: {
          formsDir?: string;
          editor?: string;
          ask: boolean;
          print: boolean;
        },
      ) => {
        await editForm({
          target: form,
          ask: opts.ask,
          editor: opts.editor,
          print: opts.print,
          openAfterAsk: opts.ask && Boolean(opts.editor),
          lookup: lookupFromOpts(opts),
        });
      },
    );

  program
    .command("verify")
    .alias("validate")
    .description("Validate form YAML(s) via the same lookup layer as run")
    .argument("[target]", "Form name/path (omit = verify global library)")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .action((target: string | undefined, opts: { formsDir?: string }) => {
      const results = verifyForm(target, lookupFromOpts(opts));
      if (!results.length) {
        logger.warn("Nothing to verify.");
        return;
      }
      let failed = 0;
      for (const row of results) {
        if (row.ok) logger.success(`${row.name} → ${row.path}`);
        else {
          failed += 1;
          logger.error(`${row.name}: ${row.error}`);
        }
      }
      if (failed) process.exitCode = 1;
    });

  program
    .command("delete")
    .description("Delete form YAML(s) from the global library only")
    .argument("<target>", "Form name or 'all'")
    .option("--yes", "Skip confirmation (required to actually delete)", false)
    .action((target: string, opts: { yes: boolean }) => {
      if (target === "all") {
        const preview = previewLibraryForms();
        console.log(`Library: ${getGformHome()}/forms`);
        console.log(`Total: ${preview.length} form(s)`);
        for (const row of preview) {
          console.log(
            `  - ${row.name}\tsteps=${row.steps}\tbytes=${row.bytes}\tmtime=${row.mtime}`,
          );
        }
        if (!opts.yes) {
          logger.warn("Pass --yes to delete all library forms. Forms only — use `gform clean` for artifacts.");
          process.exitCode = 1;
          return;
        }
        const removed = deleteAllLibraryForms();
        logger.success(`Deleted ${removed.length} library form(s)`);
        return;
      }

      if (!opts.yes) {
        const preview = previewLibraryForms().find(
          (f) => f.name === target.replace(/\.(ya?ml)$/i, ""),
        );
        if (preview) {
          console.log(
            `Will delete library form: ${preview.name} (${preview.steps} steps, ${preview.path})`,
          );
        } else {
          console.log(`Will delete library form named: ${target}`);
        }
        logger.warn("Pass --yes to confirm. Use `gform clean` for artifacts/history/auth.");
        process.exitCode = 1;
        return;
      }
      const path = deleteLibraryForm(target);
      logger.success(`Deleted ${path}`);
    });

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
        const entries = listArtifactEntries().filter((e) => {
          if (opts.form && e.form !== opts.form) return false;
          if (opts.policy && e.policy !== opts.policy) return false;
          if (opts.status && e.status !== opts.status) return false;
          return true;
        });
        if (opts.json) {
          console.log(JSON.stringify(entries, null, 2));
          return;
        }
        if (!entries.length) {
          logger.warn("No artifacts yet.");
          return;
        }
        for (const e of entries) {
          const submit = e.submit ? `\tsubmit=${e.submit}` : "";
          console.log(
            `${e.id}\t${e.kind}\tform=${e.form ?? "?"}\tpolicy=${e.policy ?? "-"}\tstatus=${e.status ?? "?"}${submit}`,
          );
        }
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
    .option("--strict", "Abort when invisible captcha flag is on", false)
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

  const auth = program.command("auth").description("Google session helpers");
  auth
    .command("login")
    .description("Sign in once and save session under $GFORM_HOME/auth")
    .option("--path <file>", "Override session path")
    .option("--url <url>", "Start URL")
    .action(async (opts: { path?: string; url?: string }) => {
      await interactiveGoogleLogin({ path: opts.path, startUrl: opts.url });
    });

  try {
    await program.parseAsync(argv);
  } catch (error) {
    if (error instanceof GformError) {
      logger.error(error.message);
      if (error.cause instanceof Error) logger.error(error.cause.message);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}
