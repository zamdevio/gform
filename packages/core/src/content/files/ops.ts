import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import type { FilesLibraryEntry } from "../../types/files/index.js";
import {
  ensureGformLayout,
  filesLibraryDir,
  getGformHome,
} from "../../paths/home.js";
import { GformError } from "../../utils/errors.js";
import { resolveFilesLibraryPath } from "./resolve-prefix.js";

function entryFor(abs: string): FilesLibraryEntry {
  const st = statSync(abs);
  return {
    name: basename(abs),
    path: abs,
    bytes: st.size,
    mtimeMs: st.mtimeMs,
  };
}

/** List files in `$GFORM_HOME/files/` (non-recursive, skips dirs / dotfiles). */
export function listFilesLibrary(home = getGformHome()): FilesLibraryEntry[] {
  ensureGformLayout(home);
  const dir = filesLibraryDir(home);
  if (!existsSync(dir)) return [];
  const rows: FilesLibraryEntry[] = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const abs = join(dir, name);
    const st = statSync(abs);
    if (!st.isFile()) continue;
    rows.push(entryFor(abs));
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export function getFilesLibraryEntry(
  name: string,
  home = getGformHome(),
): FilesLibraryEntry | null {
  const abs = resolveFilesLibraryPath(name, home);
  if (!existsSync(abs) || !statSync(abs).isFile()) return null;
  return entryFor(abs);
}

/**
 * Copy a local file into the files library.
 * `saveAs` overrides the destination basename (still no path segments).
 */
export function addToFilesLibrary(opts: {
  source: string;
  saveAs?: string;
  force?: boolean;
  home?: string;
}): FilesLibraryEntry {
  const home = opts.home ?? getGformHome();
  ensureGformLayout(home);
  const source = opts.source.trim();
  if (!source || !existsSync(source) || !statSync(source).isFile()) {
    throw new GformError(`file not found: ${source || "(empty)"}`);
  }
  const destName = opts.saveAs?.trim()
    ? basename(opts.saveAs.trim().replace(/\\/g, "/"))
    : basename(source);
  if (!destName || destName === "." || destName === "..") {
    throw new GformError(`invalid destination name: ${opts.saveAs ?? source}`);
  }
  const dest = resolveFilesLibraryPath(destName, home);
  if (existsSync(dest) && !opts.force) {
    throw new GformError(
      `files library already has ${destName} — pass --force to overwrite`,
    );
  }
  mkdirSync(dirname(dest), { recursive: true });
  // Atomic-ish: write temp then rename when overwriting across devices is rare here.
  const tmp = `${dest}.tmp-${process.pid}`;
  try {
    copyFileSync(source, tmp);
    renameSync(tmp, dest);
  } catch {
    try {
      rmSync(tmp, { force: true });
    } catch {
      /* ignore */
    }
    copyFileSync(source, dest);
  }
  return entryFor(dest);
}

export function removeFromFilesLibrary(
  name: string,
  home = getGformHome(),
): FilesLibraryEntry {
  const entry = getFilesLibraryEntry(name, home);
  if (!entry) {
    throw new GformError(`files library missing: ${name}`);
  }
  rmSync(entry.path, { force: true });
  return entry;
}

/** Read library file bytes (for `files view` / JSON). */
export function readFilesLibraryBytes(
  name: string,
  home = getGformHome(),
): { entry: FilesLibraryEntry; bytes: Uint8Array } {
  const entry = getFilesLibraryEntry(name, home);
  if (!entry) {
    throw new GformError(`files library missing: ${name}`);
  }
  return { entry, bytes: new Uint8Array(readFileSync(entry.path)) };
}
