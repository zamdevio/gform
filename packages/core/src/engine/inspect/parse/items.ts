import {
  COLLECT_EMAIL_MODE,
  FORM_QUESTION_TYPES,
  FORM_NON_ANSWERABLE_TYPES,
} from "../../../shared/constants/index.js";
import type {
  CollectEmailMode,
  FormRiskFlags,
  InspectFieldRow,
  InspectQuestion,
} from "../../../types/inspect/index.js";
import { htmlDataAttr, stripHtml } from "./html.js";

function questionTypeName(typeCode: number): string {
  return (
    (FORM_QUESTION_TYPES as Record<number, string>)[typeCode] ??
    `unknown_${typeCode}`
  );
}

/**
 * Type 7 is MC grid by default; each field ending in `[1]` means tick-box grid.
 */
function resolveGridType(typeCode: number, fields: unknown): string {
  const base = questionTypeName(typeCode);
  if (typeCode !== 7 || !Array.isArray(fields) || fields.length === 0) {
    return base;
  }
  let sawMulti = false;
  let sawSingle = false;
  for (const raw of fields) {
    if (!Array.isArray(raw) || raw.length === 0) continue;
    const last = raw[raw.length - 1];
    if (Array.isArray(last) && last[0] === 1) sawMulti = true;
    else if (Array.isArray(last) && last[0] === 0) sawSingle = true;
  }
  if (sawMulti && !sawSingle) return "checkbox_grid";
  return "grid";
}

function readItemDescription(item: unknown[]): string | null {
  if (typeof item[2] !== "string") return null;
  const text = stripHtml(item[2]).trim();
  return text || null;
}

/** Unknown codes stay answerable so init/fill can degrade instead of mid-run crash. */
function itemAnswerable(type: string): boolean {
  if (FORM_NON_ANSWERABLE_TYPES.has(type)) return false;
  return true;
}

function parseOptions(field: unknown[]): {
  options: string[];
  branches: Record<string, number>;
} {
  const options: string[] = [];
  const branches: Record<string, number> = {};
  if (!Array.isArray(field[1])) return { options, branches };

  for (const opt of field[1] as unknown[]) {
    if (!Array.isArray(opt) || typeof opt[0] !== "string" || !opt[0].trim()) {
      continue;
    }
    const label = opt[0];
    options.push(label);
    // Go-to-section-based-on-answer: option[2] is next page/section id
    if (typeof opt[2] === "number" && opt[2] > 0) {
      branches[label] = opt[2];
    }
  }
  return { options, branches };
}

function parseFieldRow(field: unknown[]): InspectFieldRow {
  let entryId: number | null = null;
  let required: boolean | null = null;
  let label: string | null = null;

  if (typeof field[0] === "number") entryId = field[0];
  if (typeof field[2] === "number") required = field[2] === 1;
  const { options, branches } = parseOptions(field);

  if (Array.isArray(field[3]) && field[3].every((x) => typeof x === "string")) {
    const parts = (field[3] as string[]).map((s) => s.trim()).filter(Boolean);
    if (parts.length) label = parts.join(" — ");
  } else if (typeof field[3] === "string" && field[3].trim()) {
    label = field[3].trim();
  }

  return { entryId, label, required, options, branches };
}

/**
 * Duration pickers often carry a flag in the time field's trailing metadata.
 * Conservative: only mark duration when an explicit sentinel appears.
 */
function detectTimeSubtype(
  type: string,
  item: unknown[],
  primary: InspectFieldRow | undefined,
): "duration" | null {
  if (type !== "time") return null;
  // Common pattern in community parsers: field slot includes duration marker
  const fields = item[4];
  if (Array.isArray(fields) && Array.isArray(fields[0])) {
    const field = fields[0] as unknown[];
    for (const slot of field) {
      if (Array.isArray(slot) && slot.includes("duration")) return "duration";
      if (slot === "duration") return "duration";
    }
  }
  // Title heuristic as last resort (no false positives on "What time…")
  const title = typeof item[1] === "string" ? item[1].toLowerCase() : "";
  if (/\bduration\b/.test(title) && primary) return "duration";
  return null;
}

/**
 * Forms file-upload allow-list when present in FB metadata.
 *
 * Important: viewform `FB_PUBLIC_LOAD_DATA_` often does **not** expose the
 * editor's type checkboxes. Trailing slots may echo the question title
 * (e.g. title "Document" → false category `document`). Never treat the
 * question title as an accept token.
 */
export function parseFileUploadAccept(item: unknown[]): string[] {
  const found = new Set<string>();
  const known = new Set([
    "pdf",
    "image",
    "video",
    "audio",
    "document",
    "spreadsheet",
    "presentation",
    "drawing",
  ]);
  const title =
    typeof item[1] === "string" ? item[1].trim().toLowerCase() : "";

  const consider = (raw: string): void => {
    const t = raw.trim().toLowerCase();
    if (!t) return;
    // Question title echo (common false positive).
    if (title && t === title) return;
    if (known.has(t)) found.add(t);
    if (t.startsWith(".") && t.length <= 8) found.add(t);
    if (/^[a-z]+\/[a-z0-9.+-]+$/i.test(t)) found.add(t);
  };

  const walk = (node: unknown, depth: number): void => {
    if (depth > 8 || node == null) return;
    if (typeof node === "string") {
      consider(node);
      return;
    }
    if (Array.isArray(node)) {
      // Dense allow-list arrays: ["pdf","image",…] — take the whole set.
      const asCats = node.filter(
        (x): x is string =>
          typeof x === "string" && known.has(x.trim().toLowerCase()),
      );
      if (
        asCats.length >= 2 &&
        asCats.length === node.filter((x) => typeof x === "string").length
      ) {
        for (const c of asCats) consider(c);
        return;
      }
      for (const child of node) walk(child, depth + 1);
    }
  };

  walk(item[4], 0);
  for (let i = 5; i < Math.min(item.length, 12); i += 1) {
    walk(item[i], 0);
  }

  // Stable category order for diffs / YAML.
  const order = [
    "document",
    "pdf",
    "spreadsheet",
    "presentation",
    "drawing",
    "image",
    "video",
    "audio",
  ];
  const list = [...found];
  list.sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b);
  });
  return list;
}

export function readCollectEmailMode(data: unknown[] | null): CollectEmailMode | null {
  if (!data || !Array.isArray(data[1])) return null;
  const form = data[1] as unknown[];
  const slot = form[10];
  if (!Array.isArray(slot)) return null;
  const mode = slot[6];
  if (mode === COLLECT_EMAIL_MODE.none) return 1;
  if (mode === COLLECT_EMAIL_MODE.verified) return 2;
  if (mode === COLLECT_EMAIL_MODE.responderInput) return 3;
  return null;
}

export function detectFlags(
  html: string,
  data: unknown[] | null,
  finalUrl?: string,
): FormRiskFlags {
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
    (lower.includes("sign in required") &&
      !lower.includes("sign in to google to save"));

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

  const collectEmailMode = readCollectEmailMode(data);
  const emailAttr = htmlDataAttr(html, "data-email-from-recipient-required");
  const collectEmail =
    emailAttr === "true" ||
    (collectEmailMode != null && collectEmailMode > COLLECT_EMAIL_MODE.none);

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
    collectEmail,
    collectEmailMode,
  };
}

export function parseFormItems(data: unknown[]): {
  items: InspectQuestion[];
  unknownTypeCodes: number[];
} {
  const form = data[1];
  if (!Array.isArray(form) || !Array.isArray(form[1])) {
    return { items: [], unknownTypeCodes: [] };
  }

  const items: InspectQuestion[] = [];
  const unknown = new Set<number>();

  for (const item of form[1] as unknown[]) {
    if (!Array.isArray(item) || item.length < 4) continue;
    const id = typeof item[0] === "number" ? item[0] : null;
    const title = typeof item[1] === "string" ? stripHtml(item[1]) : "";
    const description = readItemDescription(item as unknown[]);
    const typeCode = typeof item[3] === "number" ? item[3] : -1;
    const fields = item[4];
    const type = resolveGridType(typeCode, fields);
    if (type.startsWith("unknown_")) unknown.add(typeCode);

    const rows: InspectFieldRow[] = [];
    if (Array.isArray(fields)) {
      for (const raw of fields) {
        if (!Array.isArray(raw)) continue;
        rows.push(parseFieldRow(raw as unknown[]));
      }
    }

    const primary = rows[0];
    const branches = { ...(primary?.branches ?? {}) };
    const subtype = detectTimeSubtype(type, item, primary);
    const accept =
      type === "file_upload" ? parseFileUploadAccept(item) : [];

    items.push({
      id,
      title,
      description,
      type,
      typeCode,
      entryId: primary?.entryId ?? null,
      required: primary?.required ?? null,
      options: primary?.options ?? [],
      answerable: itemAnswerable(type),
      rows: rows.length > 1 ? rows : [],
      branches,
      subtype,
      accept,
      maxFiles: null,
      maxBytes: null,
      fileHint: null,
    });
  }

  return {
    items,
    unknownTypeCodes: [...unknown].sort((a, b) => a - b),
  };
}
