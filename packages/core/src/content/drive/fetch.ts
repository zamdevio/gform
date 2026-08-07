import type { APIRequestContext, APIResponse } from "playwright";
import { existsSync } from "node:fs";
import type { ResolvedContent } from "../../types/content/index.js";
import { GformError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import { getGformHome } from "../../paths/home.js";
import {
  lookupUrlCache,
  rememberUrlCache,
  writeContentCache,
  cacheFilePath,
} from "../cache.js";
import { sniffMime } from "../sniff.js";

/** Stable cache key for a Drive file id (reuse content cache url-index). */
export function driveCacheSource(fileId: string): string {
  return `drive:${fileId.trim()}`;
}

export function driveDownloadUrl(fileId: string, confirm?: string): string {
  const id = encodeURIComponent(fileId.trim());
  const base = `https://drive.google.com/uc?export=download&id=${id}`;
  if (confirm && confirm.length > 0) {
    return `${base}&confirm=${encodeURIComponent(confirm)}`;
  }
  return `${base}&confirm=t`;
}

/**
 * Fetch a Google Drive file using the live browser session cookies.
 * Reusable: runner (assist chips) or any host with an APIRequestContext.
 * Best-effort — virus-scan / ACL failures surface as errors for callers to
 * fall back to metadata-only.
 */
export async function fetchDriveFile(opts: {
  fileId: string;
  filename?: string;
  mimeHint?: string;
  request: APIRequestContext;
  home?: string;
}): Promise<ResolvedContent> {
  const fileId = opts.fileId.trim();
  if (!fileId) {
    throw new GformError("drive fetch needs a file id");
  }
  const home = opts.home ?? getGformHome();
  const source = driveCacheSource(fileId);

  const cached = lookupUrlCache(source, home);
  if (cached) {
    const absolutePath = cacheFilePath(cached.sha256, cached.filename, home);
    if (existsSync(absolutePath)) {
      logger.notice(
        `content · drive · cache hit · ${cached.filename} · ${cached.mime}`,
        { contentCache: "hit", driveId: fileId },
      );
      return {
        absolutePath,
        source,
        sourceKind: "drive",
        sha256: cached.sha256,
        mime: cached.mime,
        bytes: cached.bytes,
        filename: cached.filename,
        cacheHit: true,
      };
    }
  }

  logger.notice(
    `content · drive · fetching ${opts.filename ?? fileId} via signed-in session…`,
    { contentFetch: "drive", driveId: fileId },
  );

  let response = await opts.request.get(driveDownloadUrl(fileId), {
    timeout: 60_000,
    maxRedirects: 10,
  });
  let body = Buffer.from(await response.body());
  let headers = response.headers();

  if (looksLikeHtml(headers["content-type"] ?? "", body)) {
    const html = body.toString("utf8");
    const confirm =
      html.match(/confirm=([0-9A-Za-z_-]+)/)?.[1] ||
      html.match(/name="confirm"\s+value="([^"]+)"/)?.[1] ||
      "t";
    logger.notice(
      `content · drive · confirm interstitial → retry confirm=${confirm}`,
      { driveId: fileId },
    );
    response = await opts.request.get(driveDownloadUrl(fileId, confirm), {
      timeout: 60_000,
      maxRedirects: 10,
    });
    body = Buffer.from(await response.body());
    headers = response.headers();
  }

  assertOk(response, fileId);

  if (looksLikeHtml(headers["content-type"] ?? "", body)) {
    throw new GformError(
      `drive fetch returned HTML instead of file bytes (id=${fileId}). Account may lack download access.`,
    );
  }

  const bytes = new Uint8Array(body);
  const filename =
    opts.filename?.trim() ||
    filenameFromDisposition(headers["content-disposition"]) ||
    `drive-${fileId.slice(0, 8)}.bin`;
  const headerMime = (headers["content-type"] ?? "").split(";")[0]?.trim();
  const mime =
    sniffMime(bytes, filename) ||
    opts.mimeHint ||
    headerMime ||
    "application/octet-stream";

  const { absolutePath, meta, cacheHit } = writeContentCache({
    bytes,
    source,
    filename,
    mime,
    home,
  });
  rememberUrlCache(source, meta.sha256, home);

  logger.notice(
    `content · drive · ok · ${meta.filename} · ${meta.mime} · ${meta.bytes}B`,
    {
      driveId: fileId,
      sha256: meta.sha256,
      contentCache: cacheHit ? "hit" : "miss",
    },
  );
  logger.debug(
    `content · fetch · drive id=${fileId} · bytes=${meta.bytes} sha256=${meta.sha256.slice(0, 16)}… mime=${meta.mime}`,
  );

  return {
    absolutePath,
    source,
    sourceKind: "drive",
    sha256: meta.sha256,
    mime: meta.mime,
    bytes: meta.bytes,
    filename: meta.filename,
    cacheHit,
  };
}

function assertOk(response: APIResponse, fileId: string): void {
  if (response.ok()) return;
  if (response.status() < 400) return;
  throw new GformError(
    `drive fetch HTTP ${response.status()} for id=${fileId}`,
  );
}

function looksLikeHtml(contentType: string, body: Buffer): boolean {
  if (/text\/html/i.test(contentType)) return true;
  const head = body.subarray(0, 64).toString("utf8").toLowerCase();
  return head.includes("<!doctype html") || head.includes("<html");
}

function filenameFromDisposition(disposition?: string): string | undefined {
  if (!disposition) return undefined;
  const m =
    disposition.match(/filename\*=UTF-8''([^;]+)/i) ||
    disposition.match(/filename="([^"]+)"/i) ||
    disposition.match(/filename=([^;]+)/i);
  if (!m?.[1]) return undefined;
  try {
    return decodeURIComponent(m[1].trim());
  } catch {
    return m[1].trim();
  }
}
