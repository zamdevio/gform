import { basename, join, resolve, sep } from "node:path";
import { FILES_LIBRARY_PREFIX } from "../../shared/constants/index.js";
import { filesLibraryDir } from "../../paths/home.js";
import { GformError } from "../../utils/errors.js";

/** True when `path` uses the `files:` library prefix (not a filesystem path). */
export function isFilesLibraryRef(raw: string): boolean {
  return raw.trim().toLowerCase().startsWith(FILES_LIBRARY_PREFIX);
}

/**
 * Strip `files:` and return the bare library filename.
 * Rejects empty names, absolute paths, and traversal (`..`, nested dirs).
 */
export function filesLibraryName(raw: string): string {
  const trimmed = raw.trim();
  if (!isFilesLibraryRef(trimmed)) {
    throw new GformError(
      `expected ${FILES_LIBRARY_PREFIX}<name>, got: ${raw}`,
    );
  }
  const rest = trimmed.slice(FILES_LIBRARY_PREFIX.length).trim();
  if (!rest) {
    throw new GformError(
      `${FILES_LIBRARY_PREFIX} needs a filename (e.g. ${FILES_LIBRARY_PREFIX}resume.pdf)`,
    );
  }
  if (rest.includes("\0")) {
    throw new GformError(`invalid files library name: ${rest}`);
  }
  const base = basename(rest.replace(/\\/g, "/"));
  if (
    base !== rest.replace(/\\/g, "/") ||
    base === "." ||
    base === ".." ||
    base.includes("..")
  ) {
    throw new GformError(
      `${FILES_LIBRARY_PREFIX} rejects path segments — use a bare filename (got: ${rest})`,
    );
  }
  return base;
}

/** Absolute path under `$GFORM_HOME/files/` for a `files:<name>` ref or bare name. */
export function resolveFilesLibraryPath(
  refOrName: string,
  home?: string,
): string {
  const name = isFilesLibraryRef(refOrName)
    ? filesLibraryName(refOrName)
    : basename(refOrName.trim().replace(/\\/g, "/"));
  if (!name || name === "." || name === "..") {
    throw new GformError(`invalid files library name: ${refOrName}`);
  }
  const root = resolve(filesLibraryDir(home));
  const abs = resolve(join(root, name));
  if (abs !== root && !abs.startsWith(root + sep)) {
    throw new GformError(`files library path escapes home: ${refOrName}`);
  }
  return abs;
}
