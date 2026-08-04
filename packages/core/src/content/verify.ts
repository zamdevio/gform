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
import { resolveContent } from "./resolve.js";

export function isFileStep(
  step: Step,
): step is Extract<Step, { action: "file" }> {
  return step.action === "file";
}

export function fileStepHasSource(step: Extract<Step, { action: "file" }>): boolean {
  return Boolean(
    (step.path && step.path.trim()) ||
      (step.url && step.url.trim()) ||
      step.pool?.length ||
      step.urls?.length,
  );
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
 * Verify one file step: resolve + mime match.
 * `liveAcceptByQuestion` maps question title → Forms accept categories.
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
      `content · ${step.question} · no path/url (assist-only at run)`,
    );
    logger.notice(notices[0]!, { contentVerify: "assist-only" });
    return {
      question: step.question,
      ok: true,
      accept: step.accept,
      notices,
    };
  }

  const sourceUrl = step.url?.trim();
  const sourcePath = step.path?.trim();
  try {
    if (sourceUrl) {
      notices.push(`content · resolve ${sourceUrl}`);
    }
    const resolved = await resolveContent({
      path: sourcePath,
      url: sourceUrl,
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

    const match = matchAccept({
      mime: resolved.mime,
      filename: resolved.filename,
      yamlAccept: step.accept,
      liveAccept: live,
    });

    if (!match.ok) {
      const error = match.reason ?? "mime mismatch";
      logger.error(`content · ${step.question} · ${error}`, {
        contentVerify: "fail",
      });
      return {
        question: step.question,
        ok: false,
        source: resolved.source,
        mime: resolved.mime,
        accept: step.accept ?? live,
        error,
        notices,
      };
    }

    logger.notice(
      `content · ${step.question} · ${resolved.mime} matches accept`,
      { contentVerify: "ok" },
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
    logger.error(`content · ${step.question} · ${msg}`, {
      contentVerify: "fail",
    });
    return {
      question: step.question,
      ok: false,
      error: msg,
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
    // Prefer resolved path/url on step; for pooled steps verify first slot as smoke
    const concrete =
      step.pool?.length || step.urls?.length
        ? {
            ...step,
            path: step.path ?? step.pool?.[0],
            url: step.url ?? step.urls?.[0],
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
