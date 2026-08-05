import type { AcceptMatchResult } from "../types/content/index.js";

/** Google Forms-style categories + common aliases → matcher tokens. */
const CATEGORY_ALIASES: Record<string, string[]> = {
  pdf: ["pdf", "application/pdf"],
  image: ["image", "image/"],
  video: ["video", "video/"],
  audio: ["audio", "audio/"],
  document: [
    "document",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml",
    "application/vnd.oasis.opendocument.text",
    "text/plain",
    "text/rtf",
    "application/rtf",
    "application/pdf",
  ],
  spreadsheet: [
    "spreadsheet",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml",
    "application/vnd.oasis.opendocument.spreadsheet",
    "text/csv",
  ],
  presentation: [
    "presentation",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml",
    "application/vnd.oasis.opendocument.presentation",
  ],
  drawing: ["drawing", "image/", "application/pdf"],
};

const EXT_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".rtf": "application/rtf",
  ".odt": "application/vnd.oasis.opendocument.text",
  ".ods": "application/vnd.oasis.opendocument.spreadsheet",
  ".odp": "application/vnd.oasis.opendocument.presentation",
};

/** Normalize one accept token (category, mime, or `.ext` / bare `pptx`). */
export function normalizeAcceptToken(raw: string): string[] {
  const t = raw.trim().toLowerCase();
  if (!t) return [];
  if (t.startsWith(".")) {
    const mime = EXT_TO_MIME[t];
    return mime ? [t, mime] : [t];
  }
  if (CATEGORY_ALIASES[t]) return [...CATEGORY_ALIASES[t]!];
  // Bare extension without dot (common YAML: accept: [pdf, pptx])
  const asExt = `.${t}`;
  if (EXT_TO_MIME[asExt]) {
    return [asExt, EXT_TO_MIME[asExt]!];
  }
  return [t];
}

/**
 * Merge YAML `accept` (wins) with live Forms categories into matcher tokens.
 * Empty effective list = any file allowed.
 */
export function effectiveAccept(
  yamlAccept: string[] | undefined,
  liveAccept: string[] | undefined,
): string[] {
  const source =
    yamlAccept?.length ? yamlAccept : liveAccept?.length ? liveAccept : [];
  const out = new Set<string>();
  for (const token of source) {
    for (const n of normalizeAcceptToken(token)) out.add(n);
  }
  return [...out];
}

function mimeMatchesToken(mime: string, token: string): boolean {
  const m = mime.toLowerCase();
  const t = token.toLowerCase();
  if (!t) return false;
  if (t.endsWith("/") && m.startsWith(t)) return true;
  if (m === t) return true;
  if (!t.includes("/") && !t.startsWith(".")) {
    // bare category already expanded; leftover like "pdf"
    if (t === "pdf" && m === "application/pdf") return true;
    if (t === "image" && m.startsWith("image/")) return true;
    if (t === "video" && m.startsWith("video/")) return true;
    if (t === "audio" && m.startsWith("audio/")) return true;
  }
  if (t.startsWith(".") && EXT_TO_MIME[t] === m) return true;
  // prefix match for long OOXML families
  if (t.length > 3 && m.startsWith(t)) return true;
  return false;
}

/**
 * Check sniffed mime (+ optional filename ext) against effective accept tokens.
 */
export function matchAccept(opts: {
  mime: string;
  filename?: string;
  yamlAccept?: string[];
  liveAccept?: string[];
}): AcceptMatchResult {
  const effective = effectiveAccept(opts.yamlAccept, opts.liveAccept);
  const mime = opts.mime.trim().toLowerCase() || "application/octet-stream";

  if (!effective.length) {
    return { ok: true, effective, mime };
  }

  for (const token of effective) {
    if (mimeMatchesToken(mime, token)) {
      return { ok: true, effective, mime };
    }
  }

  // Extension fallback when sniff is generic
  if (opts.filename) {
    const ext = extnameLower(opts.filename);
    if (ext) {
      for (const token of effective) {
        if (token === ext) return { ok: true, effective, mime };
        if (EXT_TO_MIME[ext] && mimeMatchesToken(EXT_TO_MIME[ext]!, token)) {
          return { ok: true, effective, mime: EXT_TO_MIME[ext]! };
        }
      }
    }
  }

  return {
    ok: false,
    effective,
    mime,
    reason: formatAcceptRejectReason({
      mime,
      yamlAccept: opts.yamlAccept,
      liveAccept: opts.liveAccept,
    }),
  };
}

function formatAcceptRejectReason(opts: {
  mime: string;
  yamlAccept?: string[];
  liveAccept?: string[];
}): string {
  const yaml = opts.yamlAccept?.length ? opts.yamlAccept.join(", ") : "";
  const live = opts.liveAccept?.length ? opts.liveAccept.join(", ") : "";
  if (yaml && live) {
    return `${opts.mime} ∉ accept [${yaml}] (live form allows [${live}])`;
  }
  if (yaml) return `${opts.mime} ∉ accept [${yaml}]`;
  if (live) return `${opts.mime} ∉ accept [${live}]`;
  return `${opts.mime} ∉ accept [any]`;
}

export function extnameLower(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  const i = base.lastIndexOf(".");
  if (i <= 0) return "";
  return base.slice(i).toLowerCase();
}

export function mimeFromExtension(filename: string): string | undefined {
  const ext = extnameLower(filename);
  return ext ? EXT_TO_MIME[ext] : undefined;
}
