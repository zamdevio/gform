import { createHash } from "node:crypto";
import type { FormConfig, Step } from "../../types/config/index.js";
import { GformError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import type {
  FormInspection,
  InspectFormOpts,
} from "../../types/inspect/index.js";
import { inspectionFromModel, parseFormModel, pageNumberByItem, hasImplicitFirstSection } from "./parse/index.js";
import { fetchFormHtml } from "./fetch.js";
import { classifyFormFetch } from "./classify.js";

export async function inspectFormUrl(
  url: string,
  opts: InspectFormOpts = {},
): Promise<FormInspection> {
  const fetched = await fetchFormHtml(url, opts);
  const model = parseFormModel({
    html: fetched.html,
    url: fetched.requestUrl,
    finalUrl: fetched.finalUrl,
  });

  // Strengthen login wall when anonymous HTML has no FB but clear sign-in signals
  if (
    !model.items.length &&
    !model.flags.looksLoginWall &&
    looksLikeSignedOutFormShell(fetched.html, fetched.finalUrl)
  ) {
    model.flags.looksLoginWall = true;
    model.flags.fillable = false;
    if (!model.notes.some((n) => /login|sign-in|sign in/i.test(n))) {
      model.notes.unshift(
        "Login wall inferred — no form body without Google sign-in (common for file-upload forms).",
      );
    }
  }

  const inspection = inspectionFromModel(model);
  const fetchMeta = classifyFormFetch({ fetched, model, inspection });
  inspection.fetch = fetchMeta;

  // Mirror gate into flags/notes for older consumers
  if (fetchMeta.gate === "login_required") {
    inspection.flags.looksLoginWall = true;
    inspection.flags.fillable = false;
  }
  for (const reason of fetchMeta.reasons) {
    if (!inspection.notes.includes(reason)) inspection.notes.push(reason);
  }

  if (fetched.usedAuth) {
    inspection.notes.unshift(
      `Fetched with auth profile "${fetched.authProfile ?? "?"}".`,
    );
  }

  return inspection;
}

function looksLikeSignedOutFormShell(html: string, finalUrl: string): boolean {
  const lower = html.toLowerCase();
  const urlLower = finalUrl.toLowerCase();
  if (urlLower.includes("accounts.google.com")) return true;
  if (lower.includes("sign in to continue")) return true;
  if (lower.includes("you need a google account")) return true;
  if (
    lower.includes("associated with your google account will be recorded") &&
    !lower.includes("fb_public_load_data_")
  ) {
    return true;
  }
  if (
    lower.includes("when you upload files") &&
    !lower.includes("fb_public_load_data_")
  ) {
    return true;
  }
  return false;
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
        "Strict mode: form has file-upload questions. Use `action: file` with source: (or assist) or drop --strict.",
      );
    }
    logger.warn(
      "Form has file-upload questions — use `action: file` with source.type local|gdrive|remote (or headed assist). Google requires --auth for these forms.",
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
    case "file":
      return {
        action: step.action,
        question: step.question,
        source: step.source,
        accept: step.accept,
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
  if (inspection.pageCount > 0) {
    const breaks = inspection.typeCounts.section ?? 0;
    lines.push(
      `Pages: ${inspection.pageCount} · sections=${inspection.sectionCount}` +
        (breaks > 0 && breaks !== inspection.sectionCount
          ? ` · breaks=${breaks}`
          : "") +
        (inspection.typeCounts.title
          ? ` · title=${inspection.typeCounts.title}`
          : ""),
    );
  }
  if (inspection.fetch) {
    lines.push(`Fetch gate: ${inspection.fetch.gate}`);
    lines.push(`Fetch auth: ${inspection.fetch.usedAuth ? "yes" : "no"}`);
  }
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
  const pageOf = pageNumbersForInspection(inspection);
  const showImplicit =
    hasImplicitFirstSection(inspection.questions) && inspection.pageCount > 1;
  let paintedImplicit = false;
  for (let i = 0; i < inspection.questions.length; i += 1) {
    const q = inspection.questions[i]!;
    if (showImplicit && !paintedImplicit && pageOf[i] === 1) {
      lines.push(`  [section 1/${inspection.pageCount}] Page 1`);
      paintedImplicit = true;
    }
    if (q.type === "section") {
      const page = pageOf[i] ?? 0;
      lines.push(
        `  [section ${page}/${inspection.pageCount}] ${q.title}`,
      );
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

function pageNumbersForInspection(inspection: FormInspection): number[] {
  return pageNumberByItem(inspection.questions);
}
