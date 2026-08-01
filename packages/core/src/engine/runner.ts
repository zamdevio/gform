import { join } from "node:path";
import type { FormConfig } from "../config/types.js";
import { logger, setLogSink } from "../utils/logger.js";
import { ActionError, GformError, SubmitError } from "../utils/errors.js";
import { closeSession, launchSession, waitUntilBrowserClosed } from "./browser.js";
import { runStep } from "./actions.js";
import { withEnglishUi } from "./locale.js";
import {
  assertInspectAllowsRun,
  fingerprintConfig,
  inspectFormUrl,
} from "./inspect.js";
import {
  appendHistory,
  hasSuccessfulFingerprint,
  mapPool,
  parseDelayMs,
  sleep,
} from "./history.js";
import { configHasPools, resolveConfigForRun, type VariantMode } from "./variants.js";
import {
  extractResolvedAnswers,
  hasUniqueFieldCollision,
  uniqueFieldSignature,
} from "./answers.js";
import {
  appendRunLog,
  createBatchDir,
  createRunDir,
  writeBatchManifest,
  writeManifest,
  type BatchManifest,
  type RunManifest,
} from "./artifacts.js";
import { defaultAuthPath } from "../paths/home.js";
import { localIso } from "../utils/time.js";
import { canAssistHuman, waitForHuman } from "./human.js";
import { softWallAssistMessage } from "./walls.js";

export type RunOverrides = {
  headed?: boolean;
  keepOpen?: boolean;
  auth?: boolean;
  authPath?: string;
  strict?: boolean;
  /** Soft-wall human assist (captcha/login/validation). Default: TTY. */
  assist?: boolean;
  skipInspect?: boolean;
  runIndex?: number;
  totalRuns?: number;
  trace?: boolean;
  pwTrace?: boolean;
  debug?: boolean;
  policy?: string;
  batchDir?: string;
  batchId?: string;
};

export type BatchOverrides = RunOverrides & {
  repeat?: number;
  delay?: string;
  once?: boolean;
  skipDuplicates?: boolean;
  concurrency?: number;
  continueOnError?: boolean;
  variantMode?: VariantMode;
};

export type RunResult = {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  error?: unknown;
  runId?: string;
  runDir?: string;
  fingerprint?: string;
  submit?: RunManifest["submit"];
};

async function probePageGates(
  page: import("playwright").Page,
  opts: { auth?: boolean; assist?: boolean; headed?: boolean },
): Promise<void> {
  const url = page.url();
  const bodyText = ((await page.locator("body").innerText().catch(() => "")) || "").toLowerCase();

  if (
    bodyText.includes("no longer accepting responses") ||
    bodyText.includes("not accepting responses")
  ) {
    throw new GformError(
      "Hard wall: form is closed / not accepting responses. Nothing to assist — run state is saved.",
    );
  }

  if (
    bodyText.includes("already responded") ||
    bodyText.includes("you have already filled out this form") ||
    bodyText.includes("you've already responded")
  ) {
    throw new GformError(
      "Hard wall: this Google account already responded. Nothing to assist — run state is saved.",
    );
  }

  const loginWall =
    url.includes("accounts.google.com") ||
    (bodyText.includes("you need permission") && !bodyText.includes("what is your age"));

  if (loginWall && !opts.auth) {
    if (canAssistHuman(opts.assist) && opts.headed !== false) {
      await waitForHuman(softWallAssistMessage("login"));
      const afterUrl = page.url();
      const afterBody = (
        (await page.locator("body").innerText().catch(() => "")) || ""
      ).toLowerCase();
      const stillLogin =
        afterUrl.includes("accounts.google.com") ||
        (afterBody.includes("you need permission") && !afterBody.includes("what is your age"));
      if (stillLogin) {
        throw new GformError(
          "Login wall still present after assist. Save a session with `gform auth login` and re-run with --auth.",
        );
      }
      return;
    }
    throw new GformError(
      "Hit a Google login/permission wall. Re-run with --auth after `gform auth login`, or --headed --assist to sign in during the run.",
    );
  }
}

export async function runForm(
  config: FormConfig,
  overrides: RunOverrides = {},
): Promise<RunResult> {
  const startedAt = localIso();
  const startedMs = Date.now();
  const { runId, runDir, screenshotsDir, logPath } = createRunDir({
    form: config.name,
    policy: overrides.policy,
    batchDir: overrides.batchDir,
    runIndex: overrides.runIndex,
  });

  setLogSink((line) => appendRunLog(logPath, line));

  const answers = extractResolvedAnswers(config);
  const uniqueSig = uniqueFieldSignature(config, answers) ?? undefined;

  const manifest: RunManifest = {
    runId,
    batchId: overrides.batchId,
    form: config.name,
    url: config.url,
    policy: overrides.policy,
    status: "running",
    runIndex: overrides.runIndex,
    totalRuns: overrides.totalRuns,
    startedAt,
    answers,
    uniqueSignature: uniqueSig,
    effective: {
      headed: overrides.headed ?? config.options.headed,
      auth: Boolean(overrides.auth),
      trace: Boolean(overrides.trace),
      pwTrace: Boolean(overrides.pwTrace),
      debug: Boolean(overrides.debug),
      variantMode: config.options.variantMode,
    },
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
    authPath: overrides.authPath ?? defaultAuthPath(),
    screenshotsDir,
  });
  const { page, context } = session;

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
    }

    const url = withEnglishUi(config.url);
    logger.info(
      `${labelPrefix}Opening ${config.name} (UI locale: ${config.options.locale})`,
    );
    logger.debug(`goto ${url}`);
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: config.options.timeoutMs,
    });
    await probePageGates(page, {
      auth: overrides.auth,
      assist: overrides.assist,
      headed: overrides.headed ?? config.options.headed,
    });

    for (let i = 0; i < config.steps.length; i++) {
      const step = config.steps[i]!;
      const label = stepLabel(step);
      logger.step(i, config.steps.length, `${labelPrefix}${label}`);
      logger.debug(`executing step ${i + 1}: ${JSON.stringify(step)}`);

      try {
        const stepResult = await runStep(page, step, {
          ...config.options,
          assist: overrides.assist,
          headed: overrides.headed ?? config.options.headed,
        });
        if (step.action === "submit" && stepResult) {
          manifest.submit = stepResult;
          logger.debug(`submit outcome=${stepResult.outcome} evidence=${stepResult.evidence ?? "-"}`);
        }
        if (overrides.trace) {
          const shot = join(screenshotsDir, `step-${String(i + 1).padStart(2, "0")}.png`);
          await page.screenshot({ path: shot, fullPage: true });
          logger.debug(`trace screenshot → ${shot}`);
        }
      } catch (error) {
        if (error instanceof SubmitError) {
          manifest.submit = error.result;
        }
        const shot = join(
          screenshotsDir,
          `step-${String(i + 1).padStart(2, "0")}-FAILED.png`,
        );
        await page.screenshot({ path: shot, fullPage: true }).catch(() => undefined);
        const detail = error instanceof Error ? error.message : String(error);
        const cancelled =
          /has been closed|Target page|Target context|browser has been closed/i.test(
            detail,
          );
        if (cancelled && !manifest.submit) {
          manifest.submit = {
            outcome: "error",
            evidence: "browser/page closed",
            at: localIso(),
          };
        }
        throw new ActionError(
          cancelled
            ? `Step ${i + 1} aborted (${label}) — browser closed (Ctrl+C / SIGINT?). Screenshot: ${shot}`
            : error instanceof SubmitError
              ? `Step ${i + 1} submit=${error.result.outcome}${error.result.evidence ? ` (${error.result.evidence})` : ""}. Screenshot: ${shot}`
              : `Step ${i + 1} failed (${label}). Screenshot: ${shot}`,
          { cause: error },
        );
      }
    }

    if (overrides.pwTrace) {
      const pwPath = join(runDir, "pw-trace.zip");
      await context.tracing.stop({ path: pwPath });
      manifest.paths!.pwTrace = pwPath;
      logger.debug(`pw-trace saved → ${pwPath}`);
    }

    logger.success(`${labelPrefix}Finished ${config.name} (submit=${manifest.submit?.outcome ?? "n/a"})`);
    manifest.status = "success";
    manifest.finishedAt = localIso();
    manifest.durationMs = Date.now() - startedMs;
    writeManifest(runDir, manifest);
    return { ok: true, runId, runDir, submit: manifest.submit };
  } catch (error) {
    if (overrides.pwTrace) {
      const pwPath = join(runDir, "pw-trace.zip");
      await context.tracing.stop({ path: pwPath }).catch(() => undefined);
      manifest.paths!.pwTrace = pwPath;
    }
    manifest.status = "failed";
    manifest.finishedAt = localIso();
    manifest.durationMs = Date.now() - startedMs;
    manifest.error = error instanceof Error ? error.message : String(error);
    writeManifest(runDir, manifest);
    return { ok: false, error, runId, runDir, submit: manifest.submit };
  } finally {
    setLogSink(undefined);
    if (overrides.keepOpen) {
      // Manifests/logs already written above — wait for window close or Ctrl+C.
      await waitUntilBrowserClosed(session);
    } else {
      await closeSession(session);
    }
  }
}

export async function runFormBatch(
  config: FormConfig,
  overrides: BatchOverrides = {},
): Promise<void> {
  const repeat = Math.max(1, overrides.repeat ?? 1);
  const concurrency = Math.min(5, Math.max(1, overrides.concurrency ?? 1));
  const delayMs = parseDelayMs(overrides.delay);
  const variantMode = overrides.variantMode ?? config.options.variantMode;
  const hasPools = configHasPools(config);

  if (repeat > 1 && !hasPools) {
    logger.warn(
      "No step pools configured — every repeat uses the same answers. Add `pool:` on fields or repeats will share one fingerprint.",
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
      });
      writeManifest(runDir, {
        runId,
        form: config.name,
        policy: overrides.policy,
        status: "skipped",
        fingerprint: baseFp,
        startedAt: localIso(),
        finishedAt: localIso(),
        reason: "once",
        paths: { dir: runDir, log: join(runDir, "run.log"), screenshots: join(runDir, "screenshots") },
      });
      appendHistory({
        ts: localIso(),
        form: config.name,
        fingerprint: baseFp,
        status: "skipped",
        reason: "once",
        policy: overrides.policy,
        runId,
        artifactDir: runDir,
      });
      return;
    }
  }

  if (concurrency > 1 && delayMs > 0) {
    logger.warn("--delay applies between sequential waves; with concurrency>1 timing is best-effort.");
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
    ? createBatchDir({ form: config.name, policy: overrides.policy })
    : undefined;

  const batchManifest: BatchManifest | undefined = batch
    ? {
        batchId: batch.batchId,
        form: config.name,
        policy: overrides.policy,
        startedAt: localIso(),
        repeat,
        concurrency,
        children: [],
      }
    : undefined;

  const indices = Array.from({ length: repeat }, (_, i) => i + 1);
  let failures = 0;
  let skips = 0;
  let successes = 0;
  const succeededInBatch = new Set<string>();
  const uniqueSeenInBatch = new Set<string>();

  const runOne = async (runIndex: number): Promise<void> => {
    const resolved = resolveConfigForRun(config, runIndex, variantMode);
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
        logger.warn(
          `[run ${runIndex}/${repeat}] skipped unique-field collision scope=${config.options.unique.scope}`,
        );
        const { runId, runDir } = createRunDir({
          form: config.name,
          policy: overrides.policy,
          batchDir: batch?.batchDir,
          runIndex,
        });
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
          reason: "unique-field",
          answers,
          uniqueSignature: uniqueSig,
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
          reason: "unique-field",
          policy: overrides.policy,
          batchId: batch?.batchId,
          runId,
          artifactDir: runDir,
        });
        batchManifest?.children.push({ runId, dir: runDir, status: "skipped" });
        return;
      }
    }

    if (
      (overrides.once || overrides.skipDuplicates) &&
      (succeededInBatch.has(fingerprint) || hasSuccessfulFingerprint(fingerprint))
    ) {
      skips += 1;
      logger.warn(
        `[run ${runIndex}/${repeat}] skipped duplicate fingerprint=${fingerprint.slice(0, 12)}…`,
      );
      const { runId, runDir } = createRunDir({
        form: config.name,
        policy: overrides.policy,
        batchDir: batch?.batchDir,
        runIndex,
      });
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
        reason: overrides.once ? "once" : "skip-duplicates",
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
        reason: overrides.once ? "once" : "skip-duplicates",
        policy: overrides.policy,
        batchId: batch?.batchId,
        runId,
        artifactDir: runDir,
      });
      batchManifest?.children.push({ runId, dir: runDir, status: "skipped" });
      return;
    }

    if (runIndex > 1 && delayMs > 0 && concurrency === 1) {
      await sleep(delayMs);
    }

    logger.info(
      `[run ${runIndex}/${repeat}] variant=${variantMode} fingerprint=${fingerprint.slice(0, 12)}…`,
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
      keepOpen: overrides.keepOpen && repeat === 1,
      batchDir: batch?.batchDir,
      batchId: batch?.batchId,
    });

    if (result.runDir && result.runId) {
      batchManifest?.children.push({
        runId: result.runId,
        dir: result.runDir,
        status: result.ok ? "success" : "failed",
      });
    }

    if (result.ok) {
      successes += 1;
      succeededInBatch.add(fingerprint);
      if (uniqueSig) uniqueSeenInBatch.add(uniqueSig);
      appendHistory({
        ts: localIso(),
        form: config.name,
        fingerprint,
        status: "success",
        runIndex,
        totalRuns: repeat,
        policy: overrides.policy,
        batchId: batch?.batchId,
        runId: result.runId,
        artifactDir: result.runDir,
        submit: result.submit?.outcome,
      });
      return;
    }

    failures += 1;
    appendHistory({
      ts: localIso(),
      form: config.name,
      fingerprint,
      status: "failed",
      runIndex,
      totalRuns: repeat,
      reason: result.error instanceof Error ? result.error.message : "unknown",
      policy: overrides.policy,
      batchId: batch?.batchId,
      runId: result.runId,
      artifactDir: result.runDir,
      submit: result.submit?.outcome,
    });

    if (result.error instanceof GformError || result.error instanceof ActionError) {
      logger.error(`[run ${runIndex}/${repeat}] ${result.error.message}`);
      if (result.error.cause instanceof Error) {
        logger.error(result.error.cause.message);
      }
    } else if (result.error instanceof Error) {
      logger.error(`[run ${runIndex}/${repeat}] ${result.error.message}`);
    }

    if (!overrides.continueOnError) {
      throw result.error instanceof Error
        ? result.error
        : new GformError("Run failed", { cause: result.error });
    }
  };

  if (concurrency === 1) {
    for (const runIndex of indices) {
      await runOne(runIndex);
    }
  } else {
    await mapPool(indices, concurrency, async (runIndex) => {
      await runOne(runIndex);
    });
  }

  if (batch && batchManifest) {
    batchManifest.finishedAt = localIso();
    batchManifest.summary = { success: successes, failed: failures, skipped: skips };
    writeBatchManifest(batch.batchDir, batchManifest);
    logger.debug(`batch manifest → ${join(batch.batchDir, "batch.json")}`);
  }

  logger.info(
    `Batch done: success=${successes} failed=${failures} skipped=${skips} variantMode=${variantMode}`,
  );

  if (failures > 0) {
    process.exitCode = 1;
  }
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
    case "wait":
      return `wait ${step.ms}ms`;
  }
}
