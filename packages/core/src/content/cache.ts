import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { contentCacheDir, ensureGformLayout, getGformHome } from "../paths/home.js";
import { logger } from "../utils/logger.js";
import { sha256Hex, sniffMime, safeContentFilename } from "./sniff.js";

export type CacheMeta = {
  sha256: string;
  source: string;
  mime: string;
  bytes: number;
  filename: string;
  etag?: string;
  cachedAt: string;
};

export function contentCacheEntryDir(
  sha256: string,
  home = getGformHome(),
): string {
  return join(contentCacheDir(home), sha256);
}

export function readCacheMeta(
  sha256: string,
  home = getGformHome(),
): CacheMeta | null {
  const metaPath = join(contentCacheEntryDir(sha256, home), "meta.json");
  if (!existsSync(metaPath)) return null;
  try {
    return JSON.parse(readFileSync(metaPath, "utf8")) as CacheMeta;
  } catch {
    return null;
  }
}

export function cacheFilePath(
  sha256: string,
  filename: string,
  home = getGformHome(),
): string {
  const safe = safeContentFilename(filename, sha256);
  return join(contentCacheEntryDir(sha256, home), safe);
}

/** Write bytes into content cache; returns absolute path to blob. */
export function writeContentCache(opts: {
  bytes: Uint8Array;
  source: string;
  filename: string;
  mime?: string;
  etag?: string;
  home?: string;
}): { absolutePath: string; meta: CacheMeta; cacheHit: boolean } {
  const home = opts.home ?? getGformHome();
  ensureGformLayout(home);
  const sha256 = sha256Hex(opts.bytes);
  const dir = contentCacheEntryDir(sha256, home);
  const mime = opts.mime ?? sniffMime(opts.bytes, opts.filename);
  const filename = safeContentFilename(opts.filename, sha256);
  const absolutePath = join(dir, filename);
  const metaPath = join(dir, "meta.json");

  if (existsSync(absolutePath) && existsSync(metaPath)) {
    logger.notice(`content · cache hit · ${sha256.slice(0, 12)}… · ${mime}`, {
      contentCache: "hit",
      sha256,
    });
    const meta = readCacheMeta(sha256, home) ?? {
      sha256,
      source: opts.source,
      mime,
      bytes: opts.bytes.byteLength,
      filename,
      etag: opts.etag,
      cachedAt: new Date().toISOString(),
    };
    return { absolutePath, meta, cacheHit: true };
  }

  mkdirSync(dir, { recursive: true });
  writeFileSync(absolutePath, opts.bytes);
  const meta: CacheMeta = {
    sha256,
    source: opts.source,
    mime,
    bytes: opts.bytes.byteLength,
    filename,
    etag: opts.etag,
    cachedAt: new Date().toISOString(),
  };
  writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`);
  logger.notice(
    `content · cached · sha256:${sha256.slice(0, 12)}… · ${mime} · ${formatBytes(opts.bytes.byteLength)}`,
    { contentCache: "miss", sha256, mime, bytes: opts.bytes.byteLength },
  );
  return { absolutePath, meta, cacheHit: false };
}

/** Lookup cache by source URL via a side index (url → sha256). */
export function urlIndexPath(home = getGformHome()): string {
  return join(contentCacheDir(home), "url-index.json");
}

export function lookupUrlCache(
  url: string,
  home = getGformHome(),
): CacheMeta | null {
  const indexPath = urlIndexPath(home);
  if (!existsSync(indexPath)) return null;
  try {
    const index = JSON.parse(readFileSync(indexPath, "utf8")) as Record<
      string,
      string
    >;
    const key = createHash("sha256").update(url).digest("hex");
    const sha = index[key];
    if (!sha) return null;
    return readCacheMeta(sha, home);
  } catch {
    return null;
  }
}

export function rememberUrlCache(
  url: string,
  sha256: string,
  home = getGformHome(),
): void {
  ensureGformLayout(home);
  const indexPath = urlIndexPath(home);
  let index: Record<string, string> = {};
  if (existsSync(indexPath)) {
    try {
      index = JSON.parse(readFileSync(indexPath, "utf8")) as Record<
        string,
        string
      >;
    } catch {
      index = {};
    }
  }
  const key = createHash("sha256").update(url).digest("hex");
  index[key] = sha256;
  writeFileSync(indexPath, `${JSON.stringify(index, null, 2)}\n`);
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`;
  return `${(n / (1024 * 1024)).toFixed(1)}MB`;
}
