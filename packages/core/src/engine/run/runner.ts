import { join } from "node:path";
import type { FormConfig } from "../../types/config/index.js";
import { logger, setLogSink, getHostEmit, getActiveOp, setDebugContext, clearDebugContext } from "../../utils/logger.js";
import { emitRunMessage } from "../../shared/run/index.js";
import { ActionError, GformError, SubmitError } from "../../utils/errors.js";
import { closeSession, launchSession, waitUntilBrowserClosed } from "../browser/browser.js";
import { runStep } from "./actions.js";
import { withEnglishUi } from "../browser/locale.js";
import { preferAskChoice } from "./prefer-ask.js";
import {
  assertInspectAllowsRun,
  fingerprintConfig,
  inspectFormUrl,
} from "../inspect/inspect.js";
import {
  appendHistory,
  parseDelayMs,
  sleep,
  createBatchDir,
  createRunDir,
  ensureScreenshotsDir,
  readManifest,
  writeBatchManifest,
  writeManifest,
  withArtifactWriteWatch,
  configRefFromDir,
} from "../artifacts/index.js";
import {
  appendRunLog,
} from "../artifacts/artifacts.js";
import {
  hasSuccessfulFingerprint,
  mapPool,
} from "../artifacts/history.js";
import { assertZipPoolLengths, configHasPools, listPooledStepLengths, resolveConfigForRun } from "./variants.js";
import { resolveRunConcurrency } from "./concurrency.js";
import {
  extractResolvedAnswers,
  hasUniqueFieldCollision,
  uniqueFieldSignature,
} from "../library/answers.js";
import { resolveRunReason } from "../../shared/constants/index.js";
import { localIso } from "../../utils/time.js";
import { canAssistRun, assistUntilClear, softWallAssistMessage } from "../submit/index.js";
import type {
  BatchOverrides,
  BatchResult,
  RunOverrides,
  RunResult,
  VariantMode,
} from "../../types/run/index.js";
import type { BatchManifest, RunManifest } from "../../types/artifacts/index.js";
import {
  formatAbortDetail,
  installBatchAbortHandlers,
  beginKeepOpenPhase,
  endKeepOpenPhase,
  isBrowserClosedError,
  isRunAborted,
  markRunAborted,
  resetRunAbort,
  setAbortNotify,
} from "./abort.js";

async function probePageGates(
  page: import("playwright").Page,
  opts: {
    auth?: boolean;
    assist?: boolean;
    headed?: boolean;
    preferAsk?: boolean;
    onPreferAsk?: import("../../types/run/index.js").PreferAskHost;
    runIndex?: number;
    runTotal?: number;
  },
): Promise<void> {
  const pauseOpts = {
    runIndex: opts.runIndex ?? null,
    runTotal: opts.runTotal ?? null,
  };

  const readBody = async (): Promise<{ url: string; bodyText: string }> => {
    const url = page.url();
    const bodyText = (
      (await page.locator("body").innerText().catch(() => "")) || ""
    ).toLowerCase();
    return { url, bodyText };
  };

  const hardClosed = (bodyText: string): boolean =>
    bodyText.includes("no longer accepting responses") ||
    bodyText.includes("not accepting responses");

  const hardAlready = (bodyText: string): boolean =>
    bodyText.includes("already responded") ||
    bodyText.includes("you have already filled out this form") ||
    bodyText.includes("you've already responded");

  const isBot = (url: string, bodyText: string): boolean =>
    /google\.com\/sorry|\/sorry\/index/i.test(url) ||
    bodyText.includes("unusual traffic from your computer network") ||
    bodyText.includes("unusual traffic") ||
    bodyText.includes("i'm not a robot") ||
    bodyText.includes("im not a robot") ||
    (bodyText.includes("about this page") && bodyText.includes("recaptcha"));

  const isLogin = (url: string, bodyText: string): boolean =>
    url.includes("accounts.google.com") ||
    (bodyText.includes("you need permission") && !bodyText.includes("what is your age")) ||
    bodyText.includes("sign in to continue") ||
    bodyText.includes("you must be signed in") ||
    (bodyText.includes("sign in required") &&
      !bodyText.includes("sign in to google to save"));

  let { url, bodyText } = await readBody();

  if (hardClosed(bodyText)) {
    throw new GformError(
      "Hard wall: form is closed / not accepting responses. Nothing to assist — run state is saved.",
    );
  }

  if (hardAlready(bodyText)) {
    throw new GformError(
      "Hard wall: this Google account already responded. Nothing to assist — run state is saved.",
    );
  }

  if (isBot(url, bodyText)) {
    if (!canAssistRun(opts)) {
      if (opts.preferAsk && opts.headed === true) {
        const picked = await preferAskChoice(opts, {
          id: "soft-wall-enable-assist",
          question: "bot-check / CAPTCHA · enable headed assist?",
          choices: [
            {
              name: "Enable assist",
              value: "enable-assist",
              description: "Solve in the browser, then press Enter (no bypass)",
            },
            { name: "Abort run", value: "abort" },
          ],
        });
        if (picked === "enable-assist") {
          opts.assist = true;
        } else {
          throw new GformError(
            "prefer-ask · aborted · Google bot-check / CAPTCHA. Re-run with --headed -pa to assist — we do not bypass challenges.",
            { reasonCode: "cancelled" },
          );
        }
      }
      if (!canAssistRun(opts)) {
        throw new GformError(
          "Google bot-check / CAPTCHA (unusual traffic). Re-run with --headed --assist (and optionally --keep-open / -ko) to solve it in the browser — we do not bypass challenges. Headless never pauses for Enter.",
          { reasonCode: "assist-headed-required" },
        );
      }
    }
    await assistUntilClear(softWallAssistMessage("captcha"), {
      reason: "captcha",
      ...pauseOpts,
      check: async () => {
        const after = await readBody();
        if (hardClosed(after.bodyText)) {
          return {
            clear: false,
            reason: "closed",
            message: "Form closed while assisting — cannot continue.",
          };
        }
        if (hardAlready(after.bodyText)) {
          return {
            clear: false,
            reason: "already",
            message: "This account already responded — hard wall, cannot assist further.",
          };
        }
        if (isBot(after.url, after.bodyText)) {
          return { clear: false, reason: "captcha", message: softWallAssistMessage("captcha") };
        }
        if (!opts.auth && isLogin(after.url, after.bodyText)) {
          return { clear: false, reason: "login", message: softWallAssistMessage("login") };
        }
        return { clear: true };
      },
    });
    ({ url, bodyText } = await readBody());
    if (hardClosed(bodyText) || hardAlready(bodyText) || isBot(url, bodyText)) {
      throw new GformError(
        "Soft wall still present after assist checks. Re-run with --headed --keep-open or a quieter network.",
      );
    }
  }

  if (!opts.auth && isLogin(url, bodyText)) {
    if (!canAssistRun(opts)) {
      if (opts.preferAsk && opts.headed === true) {
        const picked = await preferAskChoice(opts, {
          id: "login-wall",
          question: "login wall · enable assist to sign in?",
          choices: [
            {
              name: "Enable assist",
              value: "enable-assist",
              description: "Sign in in the window, then press Enter",
            },
            {
              name: "Abort run",
              value: "abort",
              description: "Prefer: gform auth create → re-run with --auth",
            },
          ],
        });
        if (picked === "enable-assist") {
          opts.assist = true;
        } else {
          throw new GformError(
            "prefer-ask · aborted · login wall. Create a profile with `gform auth create` and re-run with --auth, or use --headed -pa to sign in during the run.",
            { reasonCode: "cancelled" },
          );
        }
      }
      if (!canAssistRun(opts)) {
        throw new GformError(
          "Hit a Google login/permission wall (Sign in to continue). Re-run with --auth after `gform auth create` / `activate`, or --headed so you can sign in during the run. Headless never pauses for Enter.",
          { reasonCode: opts.headed === true ? "error" : "assist-headed-required" },
        );
      }
    }
    await assistUntilClear(softWallAssistMessage("login"), {
      reason: "login",
      ...pauseOpts,
      check: async () => {
        const after = await readBody();
        if (hardClosed(after.bodyText)) {
          return {
            clear: false,
            reason: "closed",
            message: "Form closed while assisting — cannot continue.",
          };
        }
        if (hardAlready(after.bodyText)) {
          return {
            clear: false,
            reason: "already",
            message:
              "Signed in, but this Google account already responded — hard wall. Use another profile or a different form.",
          };
        }
        if (isBot(after.url, after.bodyText)) {
          return { clear: false, reason: "captcha", message: softWallAssistMessage("captcha") };
        }
        if (isLogin(after.url, after.bodyText)) {
          return { clear: false, reason: "login", message: softWallAssistMessage("login") };
        }
        return { clear: true };
      },
    });
    ({ url, bodyText } = await readBody());
    if (hardClosed(bodyText)) {
      throw new GformError(
        "Hard wall: form is closed / not accepting responses. Nothing to assist — run state is saved.",
      );
    }
    if (hardAlready(bodyText)) {
      throw new GformError(
        "Hard wall: this Google account already responded. Nothing to assist — run state is saved.",
      );
    }
    if (isLogin(url, bodyText)) {
      throw new GformError(
        "Login wall still present after assist checks. Create a profile with `gform auth create` and re-run with --auth.",
      );
    }
  }
}

export async function runForm(
  config: FormConfig,
  overrides: RunOverrides = {},
): Promise<RunResult> {
  return withArtifactWriteWatch(async () => {
  const startedAt = localIso();
  const startedMs = Date.now();
  const { runId, runDir, screenshotsDir, logPath } = createRunDir({
    form: config.name,
    policy: overrides.policy,
    batchDir: overrides.batchDir,
    runIndex: overrides.runIndex,
    configPath: overrides.batchDir ? undefined : overrides.configPath,
  });

  setLogSink((line) => appendRunLog(logPath, line));

  const answers = extractResolvedAnswers(config);
  const uniqueSig = uniqueFieldSignature(config, answers) ?? undefined;
  const configRef = configRefFromDir(runDir, overrides.configPath);
  const runningReason = resolveRunReason("running");
  let liveAcceptByQuestion: Record<string, string[]> = {};

  const manifest: RunManifest = {
    runId,
    batchId: overrides.batchId,
    form: config.name,
    url: config.url,
    policy: overrides.policy,
    status: "running",
    reason: runningReason.reason,
    message: runningReason.message,
    runIndex: overrides.runIndex,
    totalRuns: overrides.totalRuns,
    startedAt,
    answers,
    uniqueSignature: uniqueSig,
    config: configRef,
    effective: {
      headed: overrides.headed ?? false,
      auth: Boolean(overrides.auth),
      assist: canAssistRun({
        assist: overrides.assist,
        headed: overrides.headed ?? false,
      }),
      trace: Boolean(overrides.trace),
      pwTrace: Boolean(overrides.pwTrace),
      debug: Boolean(overrides.debug),
      variantMode: config.options.variantMode,
      timeoutMs: config.options.timeoutMs,
      unique: config.options.unique
        ? {
            scope: config.options.unique.scope,
            fields: [...config.options.unique.fields],
          }
        : undefined,
      tags: config.tags?.length ? [...config.tags] : undefined,
    },
    content: [],
    paths: {
      dir: runDir,
      log: logPath,
      screenshots: screenshotsDir,
    },
  };
  writeManifest(runDir, manifest);

  const labelPrefix =
    overrides.runIndex && overrides.totalRuns
      ? `[run ${overrides.runIndex}/${overrides.totalRuns}] `
      : "";

  const session = await launchSession(config.options, {
    headed: overrides.headed,
    auth: overrides.auth,
    authProfile: overrides.authProfile,
    screenshotsDir,
    requireGui: Boolean(overrides.keepOpen && overrides.headed),
    preferAsk: overrides.preferAsk,
    onPreferAsk: overrides.onPreferAsk,
  });
  const { page, context } = session;

  if (overrides.keepOpen && (overrides.headed ?? false) !== true) {
    logger.warn(
      "--keep-open needs --headed (visible window). Ignoring -ko for this run.",
    );
  }

  if ((overrides.headed ?? false) !== true) {
    logger.notice(
      "assist off · headless — soft walls / file pause need --headed (optionally -ko); source auto-upload still tried",
    );
  }

  try {
    if (overrides.pwTrace) {
      await context.tracing.start({ screenshots: true, snapshots: true });
      logger.debug("Playwright tracing started (--pw-trace)");
    }

    if (!overrides.skipInspect) {
      const inspection = await inspectFormUrl(config.url);
      logger.debug(`inspect flags=${JSON.stringify(inspection.flags)}`);
      assertInspectAllowsRun(inspection, {
        auth: overrides.auth,
        strict: overrides.strict,
        assist: overrides.assist,
      });
      if (inspection.flags.invisibleCaptchaOnSubmit === true && !overrides.strict) {
        logger.warn(
          "Invisible captcha flag is on — if challenged, --assist will pause for you to solve it (headed).",
        );
      }
      liveAcceptByQuestion = Object.fromEntries(
        inspection.questions
          .filter((q) => q.type === "file_upload" && q.accept.length)
          .map((q) => [q.title, q.accept]),
      );
      if (Object.keys(liveAcceptByQuestion).length) {
        logger.notice(
          `content · inspect form · file accept: ${Object.entries(liveAcceptByQuestion)
            .map(([q, a]) => `${q}=[${a.join(",")}]`)
            .join("; ")}`,
        );
      }
    }

    const url = withEnglishUi(config.url);
    logger.info(
      `${labelPrefix}Opening ${config.name} (UI locale: ${config.options.locale})`,
      {
        runIndex: overrides.runIndex ?? null,
        runTotal: overrides.totalRuns ?? null,
      },
    );
    logger.debug(`goto ${url}`);
    try {
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: config.options.timeoutMs,
      });
    } catch (error) {
      if (error instanceof GformError) throw error;
      const msg = error instanceof Error ? error.message : String(error);
      if (/net::|NS_ERROR_|ERR_NAME_NOT_RESOLVED|ERR_INTERNET|Timeout/i.test(msg)) {
        throw new GformError(
          `Navigation failed: ${msg}. Check DNS/VPN/internet, then retry.`,
          { cause: error },
        );
      }
      throw error;
    }
    await probePageGates(page, {
      auth: overrides.auth,
      assist: overrides.assist,
      headed: overrides.headed ?? false,
      preferAsk: overrides.preferAsk,
      onPreferAsk: overrides.onPreferAsk,
      runIndex: overrides.runIndex,
      runTotal: overrides.totalRuns,
    });

    // Let late chrome (auth redirect, section paint) settle before first fill.
    await page
      .locator(
        [
          'input[type="text"]',
          "textarea",
          '[role="radio"]',
          '[role="listbox"]',
          '[role="heading"]',
          'div[role="button"]',
        ].join(", "),
      )
      .first()
      .waitFor({ state: "visible", timeout: Math.min(15_000, config.options.timeoutMs) })
      .catch(() => undefined);

    for (let i = 0; i < config.steps.length; i++) {
      if (isRunAborted()) {
        throw new ActionError(
          `Step ${i + 1} aborted — cancelled by signal`,
        );
      }
      const step = config.steps[i]!;
      const label = stepLabel(step);
      setDebugContext({
        runIndex: overrides.runIndex ?? null,
        runTotal: overrides.totalRuns ?? null,
        stepIndex: i + 1,
        stepTotal: config.steps.length,
      });
      logger.step(i, config.steps.length, `${labelPrefix}${label}`, {
        runIndex: overrides.runIndex ?? null,
        runTotal: overrides.totalRuns ?? null,
      });

      try {
        const stepResult = await runStep(page, step, {
          ...config.options,
          assist: overrides.assist,
          headed: overrides.headed ?? false,
          preferAsk: overrides.preferAsk,
          onPreferAsk: overrides.onPreferAsk,
          onPreferAskText: overrides.onPreferAskText,
          runDir,
          liveAcceptByQuestion,
          onContent: (entry) => {
            manifest.content = [...(manifest.content ?? []), entry];
            writeManifest(runDir, manifest);
          },
        });
        if (step.action === "submit" && stepResult) {
          manifest.submit = stepResult;
          logger.debug(`submit outcome=${stepResult.outcome} evidence=${stepResult.evidence ?? "-"}`);
        }
        if (overrides.trace && !isRunAborted()) {
          const shotDir = ensureScreenshotsDir(runDir);
          const shot = join(shotDir, `step-${String(i + 1).padStart(2, "0")}.png`);
          await page.screenshot({ path: shot, fullPage: true }).catch(() => undefined);
          logger.debug(`trace screenshot → ${shot}`);
        }
      } catch (error) {
        if (error instanceof SubmitError) {
          manifest.submit = error.result;
        }
        const cancelled = isBrowserClosedError(error) || isRunAborted();
        if (cancelled) markRunAborted("browser-closed");

        let shot: string | undefined;
        if (!cancelled && !isRunAborted()) {
          const shotDir = ensureScreenshotsDir(runDir);
          shot = join(
            shotDir,
            `step-${String(i + 1).padStart(2, "0")}-FAILED.png`,
          );
          await page.screenshot({ path: shot, fullPage: true }).catch(() => undefined);
        }
        if (cancelled && !manifest.submit) {
          manifest.submit = {
            outcome: "error",
            evidence: "browser/page closed",
            at: localIso(),
          };
        }
        const shotSuffix = shot
          ? (error instanceof Error && /\n\s*Tip:/i.test(error.message)
              ? `\n  Screenshot: ${shot}`
              : `. Screenshot: ${shot}`)
          : "";
        const reasonCode =
          error instanceof GformError ? error.reasonCode : undefined;
        throw new ActionError(
          cancelled
            ? `Step ${i + 1} aborted (${label}) — browser closed (Ctrl+C / SIGINT?)${shotSuffix}`
            : error instanceof SubmitError
              ? `Step ${i + 1} submit=${error.result.outcome}${error.result.evidence ? ` (${error.result.evidence})` : ""}${shotSuffix}`
              : error instanceof GformError
                ? `${error.message}${shotSuffix}`
                : `Step ${i + 1} failed (${label})${shotSuffix}`,
          {
            cause: cancelled && !overrides.debug ? undefined : error,
            reasonCode,
          },
        );
      }
    }

    if (overrides.pwTrace && !isRunAborted()) {
      const pwPath = join(runDir, "pw-trace.zip");
      await context.tracing.stop({ path: pwPath });
      manifest.paths!.pwTrace = pwPath;
      logger.debug(`pw-trace saved → ${pwPath}`);
    }

    const submitOutcome = manifest.submit?.outcome ?? "n/a";
    logger.success(`Finished ${config.name} (submit=${submitOutcome})`, {
      runFinished: true,
      runIndex: overrides.runIndex ?? null,
      total: overrides.totalRuns ?? null,
      form: config.name,
      submit: submitOutcome,
    });
    manifest.status = "success";
    Object.assign(manifest, resolveRunReason("ok"));
    manifest.finishedAt = localIso();
    manifest.durationMs = Date.now() - startedMs;
    writeManifest(runDir, manifest);
    return { ok: true, runId, runDir, submit: manifest.submit };
  } catch (error) {
    const aborted = isBrowserClosedError(error) || isRunAborted();
    if (aborted) markRunAborted("browser-closed");
    if (overrides.pwTrace && !aborted) {
      const pwPath = join(runDir, "pw-trace.zip");
      await context.tracing.stop({ path: pwPath }).catch(() => undefined);
      manifest.paths!.pwTrace = pwPath;
    } else if (overrides.pwTrace) {
      await context.tracing.stop().catch(() => undefined);
    }
    manifest.status = aborted ? "cancelled" : "failed";
    manifest.finishedAt = localIso();
    manifest.durationMs = Date.now() - startedMs;
    const detail = aborted
      ? "cancelled — interrupted (Ctrl+C / SIGINT?)"
      : formatAbortDetail(error, Boolean(overrides.debug));
    manifest.error = detail;
    Object.assign(
      manifest,
      aborted
        ? resolveRunReason("signal")
        : error instanceof GformError && error.reasonCode
          ? resolveRunReason(error.reasonCode, detail)
          : resolveRunReason("error", detail),
    );
    writeManifest(runDir, manifest);
    return {
      ok: false,
      aborted,
      error,
      runId,
      runDir,
      submit: manifest.submit,
    };
  } finally {
    clearDebugContext();
    setLogSink(undefined);
    if (overrides.keepOpen) {
      // Manifests/logs already written — drop live panel, then wait for close/Ctrl+C.
      beginKeepOpenPhase();
      emitRunMessage(getHostEmit(), {
        op: getActiveOp(),
        level: "notice",
        message: "keep-open · waiting for browser close or Ctrl+C",
        data: { keepOpenWait: true },
      });
      try {
        await waitUntilBrowserClosed(session);
      } finally {
        endKeepOpenPhase();
        process.exitCode = 0;
        await closeSession(session).catch(() => undefined);
      }
    } else {
      await closeSession(session);
    }
  }
  });
}

export async function runFormBatch(
  config: FormConfig,
  overrides: BatchOverrides = {},
): Promise<BatchResult> {
  resetRunAbort();
  setAbortNotify((msg) => logger.warn(msg));
  const uninstallAbort = installBatchAbortHandlers();
  try {
    return await runFormBatchInner(config, overrides);
  } finally {
    uninstallAbort();
    resetRunAbort();
  }
}

async function runFormBatchInner(
  config: FormConfig,
  overrides: BatchOverrides,
): Promise<BatchResult> {
  return withArtifactWriteWatch(async () => {
  const startedMs = Date.now();
  const repeat = Math.max(1, overrides.repeat ?? 1);
  const resolvedConcurrency = resolveRunConcurrency({
    requested: overrides.concurrency ?? 1,
    repeat,
  });
  for (const w of resolvedConcurrency.warnings) logger.warn(w);
  const concurrency = resolvedConcurrency.concurrency;
  const delayMs = parseDelayMs(overrides.delay);
  const variantMode = overrides.variantMode ?? config.options.variantMode;
  const hasPools = configHasPools(config);
  assertZipPoolLengths(config, variantMode);

  if (repeat > 1 && !hasPools) {
    logger.warn(
      "No step pools configured — every repeat uses the same answers. Add `pool:` on fields or repeats will share one fingerprint.",
    );
  }

  const unique = config.options.unique;
  if (unique?.fields?.length) {
    const fields = unique.fields.join(", ");
    logger.notice(
      `Unique fields (${unique.scope}): ${fields} — colliding values skip that run.`,
    );
    if (unique.scope === "batch" && repeat === 1) {
      logger.info(
        "unique scope=batch only applies within a --repeat wave; a single run never collides with past history. Use scope=history (or --skip-duplicates) to block repeats across invocations.",
      );
    } else if (unique.scope === "history") {
      logger.info(
        "unique scope=history checks past successful runs for this form (plus this batch).",
      );
    }
  }

  if (overrides.skipDuplicates) {
    logger.notice(
      "--skip-duplicates on: fingerprints that already succeeded (history or this batch) are skipped.",
    );
  }
  if (overrides.once) {
    logger.notice(
      "--once on: skip the whole run if this form's base fingerprint already succeeded.",
    );
  }

  if (overrides.once && !hasPools) {
    const baseFp = fingerprintConfig(resolveConfigForRun(config, 1, variantMode));
    if (hasSuccessfulFingerprint(baseFp)) {
      logger.warn(
        `Skipping: identical payload already succeeded (--once). fingerprint=${baseFp.slice(0, 12)}…`,
      );
      const { runId, runDir } = createRunDir({
        form: config.name,
        policy: overrides.policy,
        configPath: overrides.configPath,
      });
      const onceReason = resolveRunReason("once");
      writeManifest(runDir, {
        runId,
        form: config.name,
        policy: overrides.policy,
        status: "skipped",
        fingerprint: baseFp,
        startedAt: localIso(),
        finishedAt: localIso(),
        reason: onceReason.reason,
        message: onceReason.message,
        config: configRefFromDir(runDir, overrides.configPath),
        paths: { dir: runDir, log: join(runDir, "run.log"), screenshots: join(runDir, "screenshots") },
      });
      appendHistory({
        ts: localIso(),
        form: config.name,
        fingerprint: baseFp,
        status: "skipped",
        reason: onceReason.reason,
        message: onceReason.message,
        policy: overrides.policy,
        runId,
        artifactDir: runDir,
      });
      return {
        success: 0,
        failed: 0,
        skipped: 1,
        aborted: 0,
        cancelledBySignal: false,
        durationMs: Date.now() - startedMs,
        artifactId: runId,
        runId,
      };
    }
  }

  if (concurrency > 1 && delayMs > 0) {
    logger.warn(
      "-D / --delay only pauses between sequential runs (-C 1). With concurrency>1 it is ignored.",
    );
  }

  if (!overrides.skipInspect) {
    const inspection = await inspectFormUrl(config.url);
    assertInspectAllowsRun(inspection, {
      auth: overrides.auth,
      strict: overrides.strict,
      assist: overrides.assist,
    });
    if (inspection.flags.invisibleCaptchaOnSubmit === true && !overrides.strict) {
      logger.warn(
        "Invisible captcha flag is on — if challenged, --assist will pause for you to solve it (headed).",
      );
    }
  }

  const useBatch = repeat > 1;
  const batch = useBatch
    ? createBatchDir({
        form: config.name,
        policy: overrides.policy,
        configPath: overrides.configPath,
      })
    : undefined;

  const batchManifest: BatchManifest | undefined = batch
    ? {
        batchId: batch.batchId,
        form: config.name,
        policy: overrides.policy,
        status: "running",
        startedAt: localIso(),
        repeat,
        concurrency,
        children: [],
        config: configRefFromDir(batch.batchDir, overrides.configPath),
      }
    : undefined;

  if (batch && batchManifest) {
    writeBatchManifest(batch.batchDir, batchManifest);
  }

  const indices = Array.from({ length: repeat }, (_, i) => i + 1);
  let failures = 0;
  let skips = 0;
  let successes = 0;
  let aborts = 0;
  let lastRunId: string | undefined;
  const succeededInBatch = new Set<string>();
  const uniqueSeenInBatch = new Set<string>();
  const abortLogged = new Set<string>();

  const runOne = async (runIndex: number): Promise<void> => {
    if (isRunAborted()) {
      aborts += 1;
      return;
    }

    /**
     * Single-run zip: advance to the next persona row that isn't blocked by
     * unique/history or --skip-duplicates / --once. Batch `-r N` keeps
     * runIndex → slot N (no remap).
     */
    let slotIndex = runIndex;
    if (variantMode === "zip" && repeat === 1) {
      const lengths = listPooledStepLengths(config);
      const zipLen = lengths.length ? Math.min(...lengths.map((r) => r.length)) : 0;
      if (zipLen > 0) {
        let picked: number | null = null;
        const blocked: number[] = [];
        for (let i = 1; i <= zipLen; i += 1) {
          const cand = resolveConfigForRun(config, i, variantMode);
          const fp = fingerprintConfig(cand);
          const answers = extractResolvedAnswers(cand);
          const sig = uniqueFieldSignature(cand, answers);
          let blockedWhy: string | null = null;
          if (sig && config.options.unique) {
            if (
              hasUniqueFieldCollision({
                form: config.name,
                signature: sig,
                scope: config.options.unique.scope,
                batchSeen: uniqueSeenInBatch,
              })
            ) {
              blockedWhy = "unique";
            }
          }
          if (
            !blockedWhy &&
            (overrides.once || overrides.skipDuplicates) &&
            (succeededInBatch.has(fp) || hasSuccessfulFingerprint(fp))
          ) {
            blockedWhy = "fingerprint";
          }
          if (blockedWhy) {
            blocked.push(i);
            continue;
          }
          picked = i;
          break;
        }
        if (picked != null && picked !== runIndex) {
          logger.info(
            `zip single-run → persona #${picked} (skipped used slots: ${blocked.join(", ") || "—"})`,
          );
          slotIndex = picked;
        } else if (picked == null && blocked.length) {
          logger.info(
            `zip single-run: all ${zipLen} persona slots used (${blocked.join(", ")}) — will skip`,
          );
        }
      }
    }

    const resolved = resolveConfigForRun(config, slotIndex, variantMode);
    const fingerprint = fingerprintConfig(resolved);
    const answers = extractResolvedAnswers(resolved);
    const uniqueSig = uniqueFieldSignature(resolved, answers);

    if (uniqueSig && config.options.unique) {
      const collision = hasUniqueFieldCollision({
        form: config.name,
        signature: uniqueSig,
        scope: config.options.unique.scope,
        batchSeen: uniqueSeenInBatch,
      });
      if (collision) {
        skips += 1;
        const fields = config.options.unique.fields.join(", ");
        const where =
          config.options.unique.scope === "batch"
            ? "already used this --repeat wave"
            : "already succeeded in history (or this batch)";
        logger.warn(
          `[run ${runIndex}/${repeat}] skipped unique-field collision scope=${config.options.unique.scope} fields=${fields} (${where})`,
          { batch: true, runIndex, total: repeat, phase: "skip" },
        );
        const { runId, runDir } = createRunDir({
          form: config.name,
          policy: overrides.policy,
          batchDir: batch?.batchDir,
          runIndex,
          configPath: batch ? undefined : overrides.configPath,
        });
        lastRunId = runId;
        const uniqueReason = resolveRunReason("unique-field");
        writeManifest(runDir, {
          runId,
          batchId: batch?.batchId,
          form: config.name,
          policy: overrides.policy,
          status: "skipped",
          fingerprint,
          runIndex,
          totalRuns: repeat,
          startedAt: localIso(),
          finishedAt: localIso(),
          reason: uniqueReason.reason,
          message: uniqueReason.message,
          answers,
          uniqueSignature: uniqueSig,
          config: configRefFromDir(runDir, overrides.configPath),
          paths: {
            dir: runDir,
            log: join(runDir, "run.log"),
            screenshots: join(runDir, "screenshots"),
          },
        });
        appendHistory({
          ts: localIso(),
          form: config.name,
          fingerprint,
          status: "skipped",
          runIndex,
          totalRuns: repeat,
          reason: uniqueReason.reason,
          message: uniqueReason.message,
          policy: overrides.policy,
          batchId: batch?.batchId,
          runId,
          artifactDir: runDir,
        });
        batchManifest?.children.push({
          runId,
          dir: runDir,
          status: "skipped",
          reason: uniqueReason.reason,
          message: uniqueReason.message,
        });
        return;
      }
    }

    if (
      (overrides.once || overrides.skipDuplicates) &&
      (succeededInBatch.has(fingerprint) || hasSuccessfulFingerprint(fingerprint))
    ) {
      skips += 1;
      const why = overrides.once ? "--once" : "--skip-duplicates";
      const where = succeededInBatch.has(fingerprint)
        ? "already succeeded earlier in this batch"
        : "already succeeded in history";
      logger.warn(
        `[run ${runIndex}/${repeat}] skipped duplicate fingerprint=${fingerprint.slice(0, 12)}… (${why}; ${where})`,
        { batch: true, runIndex, total: repeat, phase: "skip" },
      );
      const { runId, runDir } = createRunDir({
        form: config.name,
        policy: overrides.policy,
        batchDir: batch?.batchDir,
        runIndex,
        configPath: batch ? undefined : overrides.configPath,
      });
      lastRunId = runId;
      const dupReason = resolveRunReason(
        overrides.once ? "once" : "skip-duplicates",
      );
      writeManifest(runDir, {
        runId,
        batchId: batch?.batchId,
        form: config.name,
        policy: overrides.policy,
        status: "skipped",
        fingerprint,
        runIndex,
        totalRuns: repeat,
        startedAt: localIso(),
        finishedAt: localIso(),
        reason: dupReason.reason,
        message: dupReason.message,
        config: configRefFromDir(runDir, overrides.configPath),
        paths: {
          dir: runDir,
          log: join(runDir, "run.log"),
          screenshots: join(runDir, "screenshots"),
        },
      });
      appendHistory({
        ts: localIso(),
        form: config.name,
        fingerprint,
        status: "skipped",
        runIndex,
        totalRuns: repeat,
        reason: dupReason.reason,
        message: dupReason.message,
        policy: overrides.policy,
        batchId: batch?.batchId,
        runId,
        artifactDir: runDir,
      });
      batchManifest?.children.push({
        runId,
        dir: runDir,
        status: "skipped",
        reason: dupReason.reason,
        message: dupReason.message,
      });
      return;
    }

    if (runIndex > 1 && delayMs > 0 && concurrency === 1) {
      const delayLabel =
        delayMs >= 1000 && delayMs % 1000 === 0
          ? `${delayMs / 1000}s`
          : `${delayMs}ms`;
      logger.info(
        `[run ${runIndex}/${repeat}] delaying ${delayLabel} (-D)`,
        {
          batch: true,
          runIndex,
          total: repeat,
          phase: "delay",
          delayMs,
        },
      );
      const delayEnd = Date.now() + delayMs;
      while (Date.now() < delayEnd) {
        if (isRunAborted()) break;
        await sleep(Math.min(250, delayEnd - Date.now()));
      }
      emitRunMessage(getHostEmit(), {
        op: getActiveOp(),
        level: "info",
        message: `[run ${runIndex}/${repeat}] delay done`,
        data: {
          batch: true,
          runIndex,
          total: repeat,
          phase: "delay-done",
        },
      });
    }

    logger.info(
      `[run ${runIndex}/${repeat}] variant=${variantMode} fingerprint=${fingerprint.slice(0, 12)}…`,
      { batch: true, runIndex, total: repeat, phase: "start" },
    );
    logger.debug(
      `resolved answers sample: ${JSON.stringify(
        resolved.steps.filter((s) => "value" in s || "values" in s).slice(0, 3),
      )}`,
    );

    const result = await runForm(resolved, {
      ...overrides,
      skipInspect: true,
      runIndex,
      totalRuns: repeat,
      keepOpen: Boolean(overrides.keepOpen && overrides.headed && repeat === 1),
      batchDir: batch?.batchDir,
      batchId: batch?.batchId,
    });

    if (result.runDir && result.runId) {
      lastRunId = result.runId;
      const childStatus = result.ok
        ? "success"
        : result.aborted || isBrowserClosedError(result.error) || isRunAborted()
          ? "cancelled"
          : "failed";
      const childMan = readManifest(result.runDir);
      batchManifest?.children.push({
        runId: result.runId,
        dir: result.runDir,
        status: childStatus,
        reason: childMan?.reason,
        message: childMan?.message,
      });
    }

    if (result.ok) {
      successes += 1;
      succeededInBatch.add(fingerprint);
      if (uniqueSig) uniqueSeenInBatch.add(uniqueSig);
      // Progress-only signal for --live (channel verbose → not printed unless --debug).
      emitRunMessage(getHostEmit(), {
        op: getActiveOp(),
        level: "detail",
        channel: "verbose",
        message: `[run ${runIndex}/${repeat}] ok`,
        data: { batch: true, runIndex, total: repeat, phase: "ok" },
      });
      const okReason = resolveRunReason("ok");
      appendHistory({
        ts: localIso(),
        form: config.name,
        fingerprint,
        status: "success",
        runIndex,
        totalRuns: repeat,
        reason: okReason.reason,
        message: okReason.message,
        policy: overrides.policy,
        batchId: batch?.batchId,
        runId: result.runId,
        artifactDir: result.runDir,
        submit: result.submit?.outcome,
      });
      return;
    }

    const wasAbort =
      Boolean(result.aborted) ||
      isBrowserClosedError(result.error) ||
      isRunAborted();
    if (wasAbort) {
      markRunAborted("browser-closed");
      aborts += 1;
      const key = result.runId ?? `idx-${runIndex}`;
      if (!abortLogged.has(key)) {
        abortLogged.add(key);
        logger.warn(
          `[run ${runIndex}/${repeat}] aborted — browser closed (Ctrl+C / SIGINT?)`,
          { batch: true, runIndex, total: repeat, phase: "abort" },
        );
        if (overrides.debug) {
          logger.debug(formatAbortDetail(result.error, true));
        }
      }
      const cancelReason = resolveRunReason("cancelled");
      appendHistory({
        ts: localIso(),
        form: config.name,
        fingerprint,
        status: "failed",
        runIndex,
        totalRuns: repeat,
        reason: cancelReason.reason,
        message: cancelReason.message,
        policy: overrides.policy,
        batchId: batch?.batchId,
        runId: result.runId,
        artifactDir: result.runDir,
        submit: result.submit?.outcome,
      });
      // Never continue scheduling after SIGINT — even with --continue-on-error.
      return;
    }

    failures += 1;
    const failDetail = formatAbortDetail(result.error, Boolean(overrides.debug));
    const errReason =
      result.error instanceof GformError && result.error.reasonCode
        ? resolveRunReason(result.error.reasonCode, failDetail)
        : resolveRunReason("error", failDetail);
    appendHistory({
      ts: localIso(),
      form: config.name,
      fingerprint,
      status: "failed",
      runIndex,
      totalRuns: repeat,
      reason: errReason.reason,
      message: errReason.message,
      policy: overrides.policy,
      batchId: batch?.batchId,
      runId: result.runId,
      artifactDir: result.runDir,
      submit: result.submit?.outcome,
    });

  if (result.error instanceof GformError || result.error instanceof ActionError) {
      logger.error(
        `[run ${runIndex}/${repeat}] ${failDetail}`,
        { batch: true, runIndex, total: repeat, phase: "fail" },
      );
      // Tips / secondary lines already in failDetail when non-debug; debug cause is separate
      if (overrides.debug && result.error.cause instanceof Error) {
        const cause = result.error.cause.message.trim();
        if (cause && !failDetail.includes(cause)) {
          logger.debug(cause);
        }
      }
    } else if (result.error instanceof Error) {
      logger.error(
        `[run ${runIndex}/${repeat}] ${failDetail}`,
        { batch: true, runIndex, total: repeat, phase: "fail" },
      );
    }

    if (!overrides.continueOnError) {
      throw result.error instanceof Error
        ? result.error
        : new GformError("Run failed", { cause: result.error });
    }
  };

  let hardFail: unknown;
  try {
    if (concurrency === 1) {
      for (const runIndex of indices) {
        if (isRunAborted()) {
          aborts += indices.length - (runIndex - 1);
          break;
        }
        await runOne(runIndex);
      }
    } else {
      await mapPool(indices, concurrency, async (runIndex) => {
        await runOne(runIndex);
      });
    }
  } catch (error) {
    if (isRunAborted() || isBrowserClosedError(error)) {
      markRunAborted("browser-closed");
    } else {
      hardFail = error;
    }
  }

  const cancelledBySignal = isRunAborted() || aborts > 0;

  if (batch && batchManifest) {
    batchManifest.finishedAt = localIso();
    batchManifest.status = cancelledBySignal ? "cancelled" : "finished";
    batchManifest.summary = {
      success: successes,
      failed: failures,
      skipped: skips,
      cancelled: aborts,
    };
    writeBatchManifest(batch.batchDir, batchManifest);
    logger.debug(`batch manifest → ${join(batch.batchDir, "batch.json")}`);
  }

  if (cancelledBySignal) {
    logger.warn(
      `Stopping: cancelled ${aborts}/${repeat} · success=${successes} failed=${failures} skipped=${skips} · signal`,
      {
        batchSummary: true,
        success: successes,
        failed: failures,
        skipped: skips,
        aborted: aborts,
        total: repeat,
        form: config.name,
        variantMode,
        cancelled: true,
      },
    );
    if (process.exitCode == null || process.exitCode === 0) {
      process.exitCode = 130;
    }
  } else {
    const durationMs = Date.now() - startedMs;
    const summaryLabel =
      repeat === 1
        ? `Done: success=${successes} failed=${failures} skipped=${skips}`
        : `Done: ${repeat}× · success=${successes} failed=${failures} skipped=${skips} variantMode=${variantMode}`;
    logger.success(summaryLabel, {
      batchSummary: true,
      success: successes,
      failed: failures,
      skipped: skips,
      aborted: aborts,
      total: repeat,
      form: config.name,
      variantMode,
      durationMs,
    });
  }

  if (failures > 0 && !cancelledBySignal) {
    process.exitCode = 1;
  }

  const result: BatchResult = {
    success: successes,
    failed: failures,
    skipped: skips,
    aborted: aborts,
    cancelledBySignal,
    durationMs: Date.now() - startedMs,
    batchId: batch?.batchId,
    artifactId: batch?.batchId ?? lastRunId,
    runId: lastRunId,
  };

  if (hardFail) {
    // Already logged in runOne; return summary instead of rethrowing so the
    // CLI can print the footer as the last line (no duplicate outer catch).
    if (process.exitCode == null || process.exitCode === 0) {
      process.exitCode = 1;
    }
  }
  return result;
  });
}

function stepLabel(step: FormConfig["steps"][number]): string {
  switch (step.action) {
    case "radio":
      return `radio "${step.question}" → ${step.value}`;
    case "checkbox":
      return `checkbox "${step.question}" → ${step.values.join(", ")}`;
    case "text":
      return `text "${step.question}"`;
    case "select":
      return `select "${step.question}" → ${step.value}`;
    case "next":
      return "next";
    case "back":
      return "back";
    case "submit":
      return "submit";
    case "pause":
      return "pause (inspector)";
    case "file": {
      if (step.source?.type === "local") {
        return `file "${step.question}" ← ${step.source.path}`;
      }
      if (step.source?.type === "remote") {
        return `file "${step.question}" ← ${step.source.url}`;
      }
      if (step.source?.type === "gdrive") {
        return `file "${step.question}" ← gdrive:${step.source.id ?? "link"}`;
      }
      return `file "${step.question}" (assist)`;
    }
    case "wait":
      return `wait ${step.ms}ms`;
  }
}
