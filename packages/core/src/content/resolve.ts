import { existsSync, readFileSync } from "node:fs";
import { basename, isAbsolute, resolve } from "node:path";
import type { ResolvedContent } from "../types/content/index.js";
import { GformError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { getGformHome } from "../paths/home.js";
import { FILES_LIBRARY_PREFIX } from "../shared/constants/index.js";
import {
  cacheFilePath,
  lookupUrlCache,
  rememberUrlCache,
  writeContentCache,
} from "./cache.js";
import { sniffMime, sha256Hex, safeContentFilename } from "./sniff.js";
import {
  isFilesLibraryRef,
  resolveFilesLibraryPath,
} from "./files/resolve-prefix.js";

function isRemoteUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

/** Operator-facing missing-path message (typo tips, relative vs absolute). */
export function formatMissingFileMessage(
  abs: string,
  cwd?: string,
): string {
  const lines = [`file not found: ${abs}`];
  const homeTypo = abs.match(/^\/a(home\/.*)$/);
  if (homeTypo) {
    lines.push(`Did you mean /${homeTypo[1]}? (extra "a" before home)`);
  }
  const cwdHint = cwd ?? process.cwd();
  lines.push(
    `Tip: paths resolve from cwd (${cwdHint}). Prefer ${FILES_LIBRARY_PREFIX}<name>, absolute paths, or a path near the form.`,
  );
  lines.push(
    `Examples: ${FILES_LIBRARY_PREFIX}<name>  ·  ./path/to/<file>  ·  $GFORM_HOME/files/…`,
  );
  return lines.join("\n");
}

/** Resolve a local path, `files:` library ref, or remote URL into on-disk content. */
export async function resolveContent(opts: {
  path?: string;
  url?: string;
  home?: string;
  cwd?: string;
}): Promise<ResolvedContent> {
  const home = opts.home ?? getGformHome();
  const raw = (opts.url ?? opts.path ?? "").trim();
  if (!raw) {
    throw new GformError(
      "file step needs path or url (or assist-only with no auto-upload)",
    );
  }

  if (isRemoteUrl(raw) || opts.url) {
    const url = opts.url?.trim() || raw;
    return resolveRemote(url, home);
  }

  const abs = isFilesLibraryRef(raw)
    ? resolveFilesLibraryPath(raw, home)
    : isAbsolute(raw)
      ? raw
      : resolve(opts.cwd ?? process.cwd(), raw);
  if (!existsSync(abs)) {
    throw new GformError(formatMissingFileMessage(abs, opts.cwd));
  }
  const bytes = new Uint8Array(readFileSync(abs));
  const filename = basename(abs);
  const mime = sniffMime(bytes, filename);
  const sha256 = sha256Hex(bytes);
  logger.debug(
    `content · resolve · local path=${abs} · bytes=${bytes.byteLength} sha256=${sha256.slice(0, 16)}… mime=${mime}`,
  );
  return {
    absolutePath: abs,
    source: abs,
    sourceKind: "local",
    sha256,
    mime,
    bytes: bytes.byteLength,
    filename: safeContentFilename(filename, sha256),
    cacheHit: false,
  };
}

async function resolveRemote(
  url: string,
  home: string,
): Promise<ResolvedContent> {
  const cached = lookupUrlCache(url, home);
  if (cached) {
    const absolutePath = cacheFilePath(cached.sha256, cached.filename, home);
    if (existsSync(absolutePath)) {
      logger.debug(
        `content · resolve · ${truncateUrl(url)} · cache=hit bytes=${cached.bytes} sha256=${cached.sha256.slice(0, 16)}… mime=${cached.mime}`,
      );
      return {
        absolutePath,
        source: url,
        sourceKind: "remote",
        sha256: cached.sha256,
        mime: cached.mime,
        bytes: cached.bytes,
        filename: cached.filename,
        cacheHit: true,
      };
    }
  }

  logger.debug(`content · resolve · ${truncateUrl(url)} · cache=miss → fetching`);

  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "follow",
      headers: { "user-agent": "gform-content/1.0" },
    });
  } catch (error) {
    throw new GformError(
      `content fetch failed: ${url} — ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!response.ok) {
    throw new GformError(
      `content fetch HTTP ${response.status} for ${url}`,
    );
  }

  const buf = new Uint8Array(await response.arrayBuffer());
  const urlPath = new URL(url).pathname;
  const filename =
    basename(urlPath) && basename(urlPath) !== "/"
      ? basename(urlPath)
      : "download";
  const headerMime = response.headers.get("content-type")?.split(";")[0]?.trim();
  const mime = sniffMime(buf, filename) || headerMime || "application/octet-stream";
  const etag = response.headers.get("etag") ?? undefined;
  const { absolutePath, meta, cacheHit } = writeContentCache({
    bytes: buf,
    source: url,
    filename,
    mime,
    etag,
    home,
  });
  rememberUrlCache(url, meta.sha256, home);

  logger.debug(
    `content · fetch · ${truncateUrl(url)} · bytes=${meta.bytes} sha256=${meta.sha256.slice(0, 16)}… mime=${meta.mime}`,
  );

  return {
    absolutePath,
    source: url,
    sourceKind: "remote",
    sha256: meta.sha256,
    mime: meta.mime,
    bytes: meta.bytes,
    filename: meta.filename,
    cacheHit,
  };
}

function truncateUrl(url: string): string {
  return url.length > 64 ? `${url.slice(0, 61)}…` : url;
}
