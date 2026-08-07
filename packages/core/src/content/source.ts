import type { APIRequestContext } from "playwright";
import type { Step } from "../types/config/index.js";
import type { ResolvedContent } from "../types/content/index.js";
import { GformError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { effectiveAccept, matchAccept } from "./accept.js";
import { resolveContent } from "./resolve.js";
import { fetchDriveFile } from "./drive/index.js";

export type FileSourceType = "local" | "gdrive" | "remote";

export type EffectiveFileSource =
  | { type: "local"; path: string }
  | { type: "gdrive"; id: string; link?: string }
  | { type: "remote"; url: string };

const DRIVE_ID_RE = /^[A-Za-z0-9_-]{10,}$/;

/**
 * Drive "Copy link" sometimes opens AI Studio / Apps with
 * `?state={"ids":["FILE_ID"],"action":"open",…}&usp=drive_link`.
 */
function idFromDriveStateParam(state: string | null): string | null {
  if (!state?.trim()) return null;
  try {
    const parsed = JSON.parse(state) as { ids?: unknown };
    const ids = parsed.ids;
    if (!Array.isArray(ids)) return null;
    for (const entry of ids) {
      if (typeof entry === "string" && DRIVE_ID_RE.test(entry)) return entry;
    }
  } catch {
    // not JSON — ignore
  }
  return null;
}

/**
 * Parse a Drive file id from common share / open / uc URLs.
 * Returns null when the string is not a recognized Drive file link.
 */
export function parseDriveFileId(linkOrId: string): string | null {
  const raw = linkOrId.trim();
  if (!raw) return null;
  // Bare id (no slashes / query)
  if (DRIVE_ID_RE.test(raw) && !/[/:?]/.test(raw)) {
    return raw;
  }
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    if (!host.includes("google.com") && !host.includes("googleapis.com")) {
      return null;
    }
    const fromPath = u.pathname.match(/\/file\/d\/([^/]+)/)?.[1];
    if (fromPath) return fromPath;
    const fromOpen = u.pathname.match(/\/open/)
      ? u.searchParams.get("id")
      : null;
    if (fromOpen) return fromOpen;
    const fromState = idFromDriveStateParam(u.searchParams.get("state"));
    if (fromState) return fromState;
    const idParam = u.searchParams.get("id");
    if (idParam && /\/uc\b|export=download|drive\.google/.test(raw)) {
      return idParam;
    }
    // docs.google.com/document|spreadsheets|presentation — not binary Drive files
    if (/\/(document|spreadsheets|presentation)\//.test(u.pathname)) {
      return null;
    }
    return idParam && DRIVE_ID_RE.test(idParam) ? idParam : null;
  } catch {
    return null;
  }
}

/** True when the step has a configured auto-upload source (not assist-only). */
export function fileStepHasSource(
  step: Extract<Step, { action: "file" }>,
): boolean {
  if (step.source) {
    if (step.source.type === "local") return Boolean(step.source.path?.trim());
    if (step.source.type === "remote") return Boolean(step.source.url?.trim());
    if (step.source.type === "gdrive") {
      return Boolean(step.source.id?.trim() || step.source.link?.trim());
    }
  }
  return Boolean(step.pool?.length || step.urls?.length);
}

/**
 * Normalize YAML `source:` (or pool/urls after variant resolve) into one source.
 */
export function effectiveFileSource(
  step: Extract<Step, { action: "file" }>,
): EffectiveFileSource | null {
  if (step.source) {
    if (step.source.type === "local") {
      return { type: "local", path: step.source.path.trim() };
    }
    if (step.source.type === "remote") {
      return { type: "remote", url: step.source.url.trim() };
    }
    const id =
      step.source.id?.trim() ||
      (step.source.link ? parseDriveFileId(step.source.link) : null);
    if (!id) {
      throw new GformError(
        `file "${step.question}": gdrive source needs a valid id: or link: (could not parse Drive file id)`,
      );
    }
    return {
      type: "gdrive",
      id,
      link: step.source.link?.trim(),
    };
  }

  // Pools before variant resolve — smoke first slot
  if (step.pool?.length) {
    return { type: "local", path: step.pool[0]!.trim() };
  }
  if (step.urls?.length) {
    return { type: "remote", url: step.urls[0]! };
  }
  return null;
}

export type ResolveFileSourceOpts = {
  step: Extract<Step, { action: "file" }>;
  liveAccept?: string[];
  /** Required for gdrive downloads. */
  request?: APIRequestContext;
  cwd?: string;
  home?: string;
};

/**
 * Resolve configured file source to on-disk bytes with mime/size gates.
 * Logs each internal decision for operators / agents.
 */
export async function resolveConfiguredFileSource(
  opts: ResolveFileSourceOpts,
): Promise<ResolvedContent> {
  const { step } = opts;
  const effective = effectiveFileSource(step);
  if (!effective) {
    throw new GformError(
      `file "${step.question}": no source (use source.type local|gdrive|remote, or assist-only)`,
    );
  }

  logger.notice(
    `content · decide · "${step.question}" · apply source.type=${effective.type}`,
    { contentDecide: "apply", sourceType: effective.type },
  );
  logger.debug(
    `content · resolve · "${step.question}" · type=${effective.type}` +
      (effective.type === "local"
        ? ` path=${effective.path}`
        : effective.type === "remote"
          ? ` url=${effective.url.length > 64 ? `${effective.url.slice(0, 61)}…` : effective.url}`
          : ` id=${effective.id}`),
  );

  let resolved: ResolvedContent;
  if (effective.type === "local") {
    resolved = await resolveContent({
      path: effective.path,
      cwd: opts.cwd,
      home: opts.home,
    });
  } else if (effective.type === "remote") {
    resolved = await resolveContent({
      url: effective.url,
      cwd: opts.cwd,
      home: opts.home,
    });
  } else {
    if (!opts.request) {
      throw new GformError(
        `file "${step.question}": gdrive source needs a live browser session (run with --auth / headed). Re-run with --auth after gform auth create.`,
      );
    }
    resolved = await fetchDriveFile({
      fileId: effective.id,
      request: opts.request,
      home: opts.home,
    });
  }

  const match = matchAccept({
    mime: resolved.mime,
    filename: resolved.filename,
    yamlAccept: step.accept,
    liveAccept: opts.liveAccept,
  });
  const effectiveTokens = effectiveAccept(step.accept, opts.liveAccept);
  logger.debug(
    `content · accept · "${step.question}" · live=[${(opts.liveAccept ?? []).join(",") || "—"}] yaml=[${(step.accept ?? []).join(",") || "—"}] → effective=[${effectiveTokens.join(",") || "any"}]`,
  );
  if (!match.ok) {
    logger.warn(
      `content · decide · "${step.question}" · mime reject · ${resolved.mime} · ${match.reason}`,
      { contentDecide: "mime-fail" },
    );
    throw new GformError(
      `file "${step.question}": ${match.reason ?? "mime mismatch"}`,
    );
  }
  logger.notice(
    `content · decide · "${step.question}" · mime ok · ${resolved.mime}` +
      (step.accept?.length || opts.liveAccept?.length
        ? ` · accept=[${(step.accept ?? opts.liveAccept ?? []).join(",")}]`
        : " · accept=any"),
    { contentDecide: "mime-ok", mime: resolved.mime },
  );

  const maxBytes = step.maxBytes;
  if (maxBytes != null && resolved.bytes > maxBytes) {
    logger.warn(
      `content · decide · "${step.question}" · size reject · ${resolved.bytes}B > maxBytes=${maxBytes}`,
      { contentDecide: "size-fail" },
    );
    throw new GformError(
      `file "${step.question}": ${resolved.bytes} bytes exceeds maxBytes=${maxBytes}`,
    );
  }
  if (maxBytes != null) {
    logger.notice(
      `content · decide · "${step.question}" · size ok · ${resolved.bytes}B ≤ ${maxBytes}`,
      { contentDecide: "size-ok", bytes: resolved.bytes, maxBytes },
    );
  }

  return resolved;
}
