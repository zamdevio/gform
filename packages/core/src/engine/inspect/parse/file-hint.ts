/**
 * Parse Google Forms respondent copy for file-upload constraints.
 * Example: "Upload 1 supported file: PDF, document, drawing, image, presentation or video. Max 10 MB."
 *
 * These strings are hydrated into the DOM (jsname=EpCqVb) — often missing from
 * static FB_PUBLIC_LOAD_DATA_ / APIRequest HTML.
 */

const CATEGORY_ALIASES: Record<string, string> = {
  pdf: "pdf",
  document: "document",
  documents: "document",
  spreadsheet: "spreadsheet",
  spreadsheets: "spreadsheet",
  presentation: "presentation",
  presentations: "presentation",
  drawing: "drawing",
  drawings: "drawing",
  image: "image",
  images: "image",
  video: "video",
  videos: "video",
  audio: "audio",
  audios: "audio",
};

const CATEGORY_ORDER = [
  "document",
  "pdf",
  "spreadsheet",
  "presentation",
  "drawing",
  "image",
  "video",
  "audio",
] as const;

function categoryRank(token: string): number {
  const i = CATEGORY_ORDER.indexOf(token as (typeof CATEGORY_ORDER)[number]);
  return i >= 0 ? i : 1000;
}

function sortCategories(tokens: string[]): string[] {
  return [...tokens].sort(
    (a, b) => categoryRank(a) - categoryRank(b) || a.localeCompare(b),
  );
}

export type ParsedFileUploadHint = {
  /** Raw respondent constraint line. */
  hint: string;
  /** Forms categories (pdf, document, …). Empty when unrestricted / unknown. */
  accept: string[];
  /** Max files per question ("Upload 1 supported file"). */
  maxFiles: number | null;
  /** Per-file size cap from "Max 10 MB" (bytes). */
  maxBytes: number | null;
};

const HINT_RE =
  /Upload\s+(?:up\s+to\s+)?(\d+)\s+supported\s+files?\s*:?\s*([^.]*)\.\s*Max\s+(\d+(?:\.\d+)?)\s*(KB|MB|GB)\.?/gi;

const SIZE_ONLY_RE = /\bMax\s+(\d+(?:\.\d+)?)\s*(KB|MB|GB)\b/i;
const COUNT_ONLY_RE =
  /Upload\s+(?:up\s+to\s+)?(\d+)\s+supported\s+files?\b/i;

function sizeToBytes(n: number, unit: string): number {
  const u = unit.toUpperCase();
  if (u === "KB") return Math.round(n * 1024);
  if (u === "GB") return Math.round(n * 1024 * 1024 * 1024);
  return Math.round(n * 1024 * 1024);
}

function parseCategoryList(raw: string): string[] {
  const parts = raw
    .replace(/\bor\b/gi, ",")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  const out = new Set<string>();
  for (const part of parts) {
    const key = part.replace(/\.+$/, "");
    const mapped = CATEGORY_ALIASES[key];
    if (mapped) out.add(mapped);
  }
  return sortCategories([...out]);
}

/** Parse one constraint line (or return null if not a file hint). */
export function parseFileUploadHintLine(line: string): ParsedFileUploadHint | null {
  const text = line.replace(/\s+/g, " ").trim();
  if (!text) return null;
  HINT_RE.lastIndex = 0;
  const m = HINT_RE.exec(text);
  if (m) {
    return {
      hint: text,
      maxFiles: Number(m[1]),
      accept: parseCategoryList(m[2] ?? ""),
      maxBytes: sizeToBytes(Number(m[3]), m[4] ?? "MB"),
    };
  }
  // Partial lines still useful
  if (!/supported file/i.test(text) && !SIZE_ONLY_RE.test(text)) return null;
  const count = COUNT_ONLY_RE.exec(text)?.[1];
  const size = SIZE_ONLY_RE.exec(text);
  const colon = text.indexOf(":");
  const listPart =
    colon >= 0 ? text.slice(colon + 1).replace(/\.\s*Max\b.*/i, "") : "";
  return {
    hint: text,
    maxFiles: count ? Number(count) : null,
    accept: listPart ? parseCategoryList(listPart) : [],
    maxBytes: size ? sizeToBytes(Number(size[1]), size[2] ?? "MB") : null,
  };
}

/**
 * Find all file-upload hints in HTML or plain text (hydrated page source).
 * Prefer `div[jsname=EpCqVb]` when present.
 */
export function extractFileUploadHints(htmlOrText: string): ParsedFileUploadHint[] {
  const out: ParsedFileUploadHint[] = [];
  const seen = new Set<string>();

  const push = (line: string) => {
    const parsed = parseFileUploadHintLine(line);
    if (!parsed || seen.has(parsed.hint)) return;
    seen.add(parsed.hint);
    out.push(parsed);
  };

  // Hydrated constraint nodes
  for (const m of htmlOrText.matchAll(
    /jsname="EpCqVb"[^>]*>([^<]+)</gi,
  )) {
    push(m[1] ?? "");
  }

  // Fallback: any Upload N supported file… line
  HINT_RE.lastIndex = 0;
  for (const m of htmlOrText.matchAll(HINT_RE)) {
    push(m[0] ?? "");
  }

  return out;
}

/** Merge hint into a file question (by order when titles unknown). */
export function applyFileUploadHint(
  accept: string[],
  hint: ParsedFileUploadHint,
): {
  accept: string[];
  maxFiles: number | null;
  maxBytes: number | null;
  fileHint: string | null;
} {
  const merged = new Set(
    [...accept, ...hint.accept].map((t) => t.trim().toLowerCase()).filter(Boolean),
  );
  const ordered = sortCategories([...merged]);
  return {
    accept: ordered,
    maxFiles: hint.maxFiles,
    maxBytes: hint.maxBytes,
    fileHint: hint.hint,
  };
}
