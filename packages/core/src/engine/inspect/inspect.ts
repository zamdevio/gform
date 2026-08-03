import { createHash } from "node:crypto";
import type { FormConfig, Step } from "../../types/config/index.js";
import { GformError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import type { FormInspection } from "../../types/inspect/index.js";
import {
  inspectionFromModel,
  parseFormModel,
} from "./parse/index.js";

/** DNS / offline / TLS failures from `fetch` → clear GformError (never raw TypeError). */
export function networkErrorMessage(error: unknown, hostHint?: string): string {
  const err = error instanceof Error ? error : new Error(String(error));
  const cause =
    err.cause instanceof Error
      ? err.cause
      : err.cause != null
        ? new Error(String(err.cause))
        : null;
  const code =
    (cause && "code" in cause && typeof (cause as { code?: unknown }).code === "string"
      ? (cause as { code: string }).code
      : null) ??
    ("code" in err && typeof (err as { code?: unknown }).code === "string"
      ? (err as { code: string }).code
      : null);
  const host =
    hostHint ??
    (cause && "hostname" in cause && typeof (cause as { hostname?: unknown }).hostname === "string"
      ? (cause as { hostname: string }).hostname
      : undefined);

  if (
    code === "EAI_AGAIN" ||
    code === "ENOTFOUND" ||
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    code === "ENETUNREACH" ||
    /getaddrinfo|fetch failed|network/i.test(err.message) ||
    (cause && /getaddrinfo|fetch failed|network/i.test(cause.message))
  ) {
    const where = host ? ` (${host})` : "";
    return (
      `Network error${where}: cannot reach Google Forms` +
      (code ? ` [${code}]` : "") +
      ". Check DNS/VPN/internet, then retry."
    );
  }
  return cause ? `${err.message}: ${cause.message}` : err.message;
}

export async function inspectFormUrl(url: string): Promise<FormInspection> {
  const target = new URL(url);
  target.searchParams.set("hl", "en");

  let response: Response;
  try {
    response = await fetch(target.toString(), {
      headers: {
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      },
      redirect: "follow",
    });
  } catch (error) {
    throw new GformError(networkErrorMessage(error, target.hostname), { cause: error });
  }

  let html: string;
  try {
    html = await response.text();
  } catch (error) {
    throw new GformError(networkErrorMessage(error, target.hostname), { cause: error });
  }

  const model = parseFormModel({
    html,
    url: target.toString(),
    finalUrl: response.url,
  });
  return inspectionFromModel(model);
}

export function assertInspectAllowsRun(
  inspection: FormInspection,
  opts: { auth?: boolean; strict?: boolean; assist?: boolean },
): void {
  const { flags } = inspection;
  if (flags.looksClosed) {
    throw new GformError(
      "Hard wall: form is closed / not accepting responses. Nothing to assist.",
    );
  }
  if (flags.looksBotCheck) {
    logger.warn(
      "Google bot-check / unusual traffic — use --headed --assist (or --keep-open) and solve the CAPTCHA in the browser. We do not bypass challenges.",
    );
  }
  if (flags.looksLoginWall && !opts.auth) {
    logger.warn(
      "Form looks like a login wall. Use --auth after `gform auth create` / `activate`, or --headed (assist) to sign in during the run.",
    );
  }
  if (flags.looksAlreadyResponded) {
    throw new GformError(
      "Hard wall: this Google account already responded. Nothing to assist.",
    );
  }
  if (flags.hasFileUpload) {
    if (opts.strict) {
      throw new GformError(
        "Strict mode: form has file-upload questions. Add a `pause` step for the upload, or drop --strict.",
      );
    }
    logger.warn(
      "Form has file-upload questions — automation cannot pick OS files. Add a `pause` step (optional message) and complete uploads by hand.",
    );
  }
  if (flags.collectEmail && !opts.auth) {
    if (opts.strict) {
      throw new GformError(
        "Strict mode: form collects respondent email — pass --auth (signed-in profile), or drop --strict.",
      );
    }
    logger.warn(
      "Form collects respondent email — use --auth after `gform auth create` / `activate` (or --strict to hard-fail).",
    );
  }
  if (!flags.fillable && !opts.auth && !flags.looksBotCheck) {
    logger.warn(
      "Form does not look fillable anonymously — try --auth or --headed --assist.",
    );
  }
  if (opts.strict && flags.invisibleCaptchaOnSubmit === true) {
    throw new GformError(
      "Strict mode: invisible captcha flag is enabled (use non-strict + --assist to solve manually).",
    );
  }
}

export function fingerprintConfig(config: FormConfig): string {
  const normalizedSteps = config.steps.map((step) => normalizeStep(step));
  const payload = JSON.stringify({
    name: config.name,
    url: config.url,
    steps: normalizedSteps,
  });
  return createHash("sha256").update(payload).digest("hex");
}

function normalizeStep(step: Step): unknown {
  switch (step.action) {
    case "radio":
    case "text":
    case "select":
      return { action: step.action, question: step.question, value: step.value };
    case "checkbox":
      return {
        action: step.action,
        question: step.question,
        values: [...step.values].sort(),
      };
    case "wait":
      return { action: step.action, ms: step.ms };
    default:
      return { action: step.action };
  }
}

export function formatInspection(inspection: FormInspection): string {
  const lines: string[] = [];
  lines.push(`URL: ${inspection.url}`);
  lines.push(`Form ID: ${inspection.formId ?? "(unknown)"}`);
  lines.push(`Title: ${inspection.title ?? "(unknown)"}`);
  lines.push(`Questions (answerable): ${inspection.questionCount}`);
  lines.push(`Types: ${JSON.stringify(inspection.typeCounts)}`);
  lines.push("Flags:");
  lines.push(`  fillable: ${inspection.flags.fillable}`);
  lines.push(`  closed: ${inspection.flags.looksClosed}`);
  lines.push(`  loginWall: ${inspection.flags.looksLoginWall}`);
  lines.push(`  alreadyResponded: ${inspection.flags.looksAlreadyResponded}`);
  lines.push(`  botCheck: ${inspection.flags.looksBotCheck}`);
  lines.push(`  fileUpload: ${inspection.flags.hasFileUpload}`);
  lines.push(`  collectEmail: ${inspection.flags.collectEmail}`);
  lines.push(
    `  collectEmailMode: ${inspection.flags.collectEmailMode ?? "(unknown)"}`,
  );
  lines.push(
    `  invisibleCaptchaOnSubmit: ${inspection.flags.invisibleCaptchaOnSubmit}`,
  );
  if (inspection.notes.length) {
    lines.push("Notes:");
    for (const note of inspection.notes) lines.push(`  - ${note}`);
  }
  lines.push("Questions:");
  for (const q of inspection.questions) {
    if (q.type === "section") {
      lines.push(`  [section] ${q.title}`);
      continue;
    }
    if (q.type === "title") {
      lines.push(`  [title] ${q.title}`);
      continue;
    }
    const req = q.required ? "required" : "optional";
    const opts = q.options.length ? ` opts=${JSON.stringify(q.options)}` : "";
    lines.push(`  - (${q.type}, ${req}) ${q.title}${opts}`);
  }
  return lines.join("\n");
}
