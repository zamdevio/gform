import { createHash } from "node:crypto";
import type { FormConfig, Step } from "../../types/config/index.js";
import { GformError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import type {
  FormInspection,
  FormRiskFlags,
  InspectQuestion,
} from "../../types/inspect/index.js";

const QUESTION_TYPES: Record<number, string> = {
  0: "short_text",
  1: "paragraph",
  2: "multiple_choice",
  3: "dropdown",
  4: "checkboxes",
  5: "linear_scale",
  7: "grid",
  8: "section",
  9: "date",
  10: "time",
  13: "file_upload",
};

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseFbPublicLoadData(html: string): unknown[] | null {
  const match = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*(\[.*?\]);\s*<\/script>/s);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]) as unknown[];
  } catch {
    return null;
  }
}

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

function detectFlags(html: string, finalUrl?: string): FormRiskFlags {
  const lower = html.toLowerCase();
  const urlLower = (finalUrl ?? "").toLowerCase();
  const captchaAttr = html.match(
    /data-should-execute-invisible-captcha-on-form-submit="(true|false)"/i,
  );

  const looksClosed =
    lower.includes("no longer accepting responses") ||
    lower.includes("not accepting responses") ||
    lower.includes("form is no longer accepting");

  const looksLoginWall =
    (lower.includes("accounts.google.com/servicelogin") &&
      !lower.includes('action="https://docs.google.com/forms')) ||
    lower.includes("you need permission") ||
    lower.includes("sign in to continue") ||
    (lower.includes("sign in required") && !lower.includes("sign in to google to save"));

  const looksAlreadyResponded =
    lower.includes("already responded") ||
    lower.includes("you have already filled out this form") ||
    lower.includes("you've already responded");

  const looksBotCheck =
    urlLower.includes("google.com/sorry") ||
    urlLower.includes("/sorry/index") ||
    lower.includes("unusual traffic from your computer network") ||
    lower.includes("unusual traffic") ||
    lower.includes("i'm not a robot") ||
    lower.includes("im not a robot") ||
    (lower.includes("about this page") && lower.includes("recaptcha"));

  const fillable =
    html.includes("formResponse") &&
    (html.includes('id="mG61Hd"') || html.includes("FB_PUBLIC_LOAD_DATA_"));

  return {
    hasFileUpload: false,
    invisibleCaptchaOnSubmit: captchaAttr
      ? captchaAttr[1]!.toLowerCase() === "true"
      : null,
    looksClosed,
    looksLoginWall,
    looksAlreadyResponded,
    looksBotCheck,
    fillable: fillable && !looksClosed && !looksLoginWall && !looksBotCheck,
  };
}

function parseQuestions(data: unknown[]): InspectQuestion[] {
  const form = data[1];
  if (!Array.isArray(form) || !Array.isArray(form[1])) return [];

  const out: InspectQuestion[] = [];
  for (const item of form[1] as unknown[]) {
    if (!Array.isArray(item) || item.length < 4) continue;
    const id = typeof item[0] === "number" ? item[0] : null;
    const title = typeof item[1] === "string" ? stripHtml(item[1]) : "";
    const typeCode = typeof item[3] === "number" ? item[3] : -1;
    let entryId: number | null = null;
    let required: boolean | null = null;
    const options: string[] = [];

    const fields = item[4];
    if (Array.isArray(fields) && Array.isArray(fields[0])) {
      const field = fields[0] as unknown[];
      if (typeof field[0] === "number") entryId = field[0];
      if (typeof field[2] === "number") required = field[2] === 1;
      if (Array.isArray(field[1])) {
        for (const opt of field[1] as unknown[]) {
          if (Array.isArray(opt) && typeof opt[0] === "string" && opt[0].trim()) {
            options.push(opt[0]);
          }
        }
      }
    }

    out.push({
      id,
      title,
      type: QUESTION_TYPES[typeCode] ?? `unknown_${typeCode}`,
      typeCode,
      entryId,
      required,
      options,
    });
  }
  return out;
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

  const data = parseFbPublicLoadData(html);
  const flags = detectFlags(html, response.url);
  const notes: string[] = [];

  let formId: string | null = null;
  let title: string | null = null;
  let description: string | null = null;
  let questions: InspectQuestion[] = [];

  if (data) {
    formId = typeof data[14] === "string" ? data[14] : null;
    title = typeof data[3] === "string" ? data[3] : null;
    if (Array.isArray(data[1])) {
      if (typeof data[1][0] === "string") description = stripHtml(data[1][0]);
      if (typeof data[1][8] === "string") title = data[1][8];
    }
    questions = parseQuestions(data);
  } else {
    notes.push("FB_PUBLIC_LOAD_DATA_ not found — form may require login or be unavailable.");
  }

  flags.hasFileUpload = questions.some((q) => q.type === "file_upload");
  if (flags.hasFileUpload) {
    notes.push("File upload question detected — Google requires sign-in; uploads unsupported.");
  }
  if (flags.invisibleCaptchaOnSubmit === true) {
    notes.push("Invisible captcha flag is on — submit may be challenged.");
  }
  if (flags.looksBotCheck) {
    notes.push(
      "Google bot-check / unusual-traffic page detected — solve CAPTCHA headed with assist (no bypass).",
    );
  }
  if (flags.looksClosed) notes.push("Form appears closed / not accepting responses.");
  if (flags.looksLoginWall) notes.push("Login/permission wall detected.");
  if (flags.looksAlreadyResponded) notes.push("Already-responded page detected.");
  notes.push(
    "Limit-to-1 / collect-email / org-restrict are NOT exposed as public named flags; detect via login wall or signed-in already-responded.",
  );

  const typeCounts: Record<string, number> = {};
  for (const q of questions) {
    typeCounts[q.type] = (typeCounts[q.type] ?? 0) + 1;
  }

  return {
    url: target.toString(),
    formId,
    title,
    description,
    questionCount: questions.filter((q) => q.type !== "section").length,
    questions,
    typeCounts,
    flags,
    notes,
  };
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
  lines.push(`Questions (excl. sections): ${inspection.questionCount}`);
  lines.push(`Types: ${JSON.stringify(inspection.typeCounts)}`);
  lines.push("Flags:");
  lines.push(`  fillable: ${inspection.flags.fillable}`);
  lines.push(`  closed: ${inspection.flags.looksClosed}`);
  lines.push(`  loginWall: ${inspection.flags.looksLoginWall}`);
  lines.push(`  alreadyResponded: ${inspection.flags.looksAlreadyResponded}`);
  lines.push(`  botCheck: ${inspection.flags.looksBotCheck}`);
  lines.push(`  fileUpload: ${inspection.flags.hasFileUpload}`);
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
    const req = q.required ? "required" : "optional";
    const opts = q.options.length ? ` opts=${JSON.stringify(q.options)}` : "";
    lines.push(`  - (${q.type}, ${req}) ${q.title}${opts}`);
  }
  return lines.join("\n");
}
