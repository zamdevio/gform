import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type {
  ArtifactContentEntry,
  ContentStatus,
  ContentVerifyVerdict,
  ResolvedContent,
} from "../types/content/index.js";
import type { FormConfig, Step } from "../types/config/index.js";
import { logger } from "../utils/logger.js";
import { matchAccept } from "./accept.js";
import {
  fileStepHasSource,
  resolveConfiguredFileSource,
} from "./source.js";

export function isFileStep(
  step: Step,
): step is Extract<Step, { action: "file" }> {
  return step.action === "file";
}

/** Copy resolved content into `artifacts/<id>/content/` and build a manifest row. */
export function persistArtifactContent(opts: {
  runDir: string;
  question: string;
  resolved: ResolvedContent;
  accept?: string[];
  status: ContentStatus;
}): ArtifactContentEntry {
  const contentDir = join(opts.runDir, "content");
  mkdirSync(contentDir, { recursive: true });
  const rel = `content/${opts.resolved.filename}`;
  const dest = join(opts.runDir, rel);
  copyFileSync(opts.resolved.absolutePath, dest);
  return {
    question: opts.question,
    source: opts.resolved.source,
    sourceKind: opts.resolved.sourceKind,
    path: rel,
    sha256: opts.resolved.sha256,
    mime: opts.resolved.mime,
    bytes: opts.resolved.bytes,
    accept: opts.accept,
    status: opts.status,
  };
}

/**
 * Verify one file step: resolve + mime (+ maxBytes) match.
 * `liveAcceptByQuestion` maps question title → Forms accept categories.
 * Note: gdrive verify without a browser request only checks schema / assist-only.
 */
export async function verifyFileStep(opts: {
  step: Extract<Step, { action: "file" }>;
  liveAcceptByQuestion?: Record<string, string[]>;
  cwd?: string;
  home?: string;
}): Promise<ContentVerifyVerdict> {
  const notices: string[] = [];
  const { step } = opts;
  const live =
    opts.liveAcceptByQuestion?.[step.question] ??
    opts.liveAcceptByQuestion?.[step.question.trim()];

  if (!fileStepHasSource(step)) {
    notices.push(
      `content · ${step.question} · no source (assist-only at run)`,
    );
    logger.debug(notices[0]!);
    logger.debug(`verify · content · "${step.question}" · assist-only (no source)`);
    return {
      question: step.question,
      ok: true,
      accept: step.accept,
      notices,
    };
  }

  if (step.source?.type === "gdrive") {
    notices.push(
      `content · ${step.question} · gdrive — verify does not download; run with auth to fetch: gform run <form> --auth`,
    );
    logger.debug(notices[notices.length - 1]!);
    return {
      question: step.question,
      ok: true,
      accept: step.accept ?? live,
      notices,
    };
  }

  try {
    logger.debug(
      `verify · content · "${step.question}" · resolve + accept` +
        (live?.length ? ` · live=[${live.join(",")}]` : ""),
    );
    const resolved = await resolveConfiguredFileSource({
      step,
      liveAccept: live,
      cwd: opts.cwd,
      home: opts.home,
    });
    notices.push(
      `content · ${step.question} · ${resolved.mime} · sha256:${resolved.sha256.slice(0, 12)}…`,
    );
    if (live?.length) {
      notices.push(
        `content · accept live=[${live.join(",")}] yaml=[${(step.accept ?? []).join(",") || "—"}]`,
      );
    }
    logger.debug(
      `verify · content · "${step.question}" · mime=${resolved.mime} bytes=${resolved.bytes} sha256=${resolved.sha256.slice(0, 16)}… ok`,
    );
    return {
      question: step.question,
      ok: true,
      source: resolved.source,
      mime: resolved.mime,
      accept: step.accept ?? live,
      notices,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const firstLine = msg.split("\n")[0] ?? msg;
    logger.error(`content · ${step.question} · ${firstLine}`, {
      contentVerify: "fail",
    });
    for (const tip of msg.split("\n").slice(1)) {
      if (tip.trim()) logger.notice(tip);
    }
    const withTip =
      /∉ accept|mime/i.test(msg) && !/verify <form> --check/i.test(msg)
        ? `${msg}\n  Tip: sync accept from the live form: gform verify <form> --check -A`
        : msg;
    return {
      question: step.question,
      ok: false,
      error: withTip,
      notices,
    };
  }
}

/** Verify every `file` step on a form config. */
export async function verifyFormContent(opts: {
  config: FormConfig;
  liveAcceptByQuestion?: Record<string, string[]>;
  cwd?: string;
  home?: string;
}): Promise<ContentVerifyVerdict[]> {
  const out: ContentVerifyVerdict[] = [];
  for (const step of opts.config.steps) {
    if (!isFileStep(step)) continue;
    // Pooled steps: smoke-verify first slot as concrete source
    const concrete =
      step.pool?.length
        ? {
            ...step,
            source: { type: "local" as const, path: step.pool[0]! },
            pool: undefined,
            urls: undefined,
          }
        : step.urls?.length
          ? {
              ...step,
              source: { type: "remote" as const, url: step.urls[0]! },
              pool: undefined,
              urls: undefined,
            }
          : step;
    out.push(
      await verifyFileStep({
        step: concrete,
        liveAcceptByQuestion: opts.liveAcceptByQuestion,
        cwd: opts.cwd,
        home: opts.home,
      }),
    );
  }
  return out;
}
