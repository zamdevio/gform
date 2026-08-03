import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseDocument } from "yaml";
import { stampFormYaml } from "../../config/header.js";
import { loadFormConfig, resolveFormPath } from "../../config/load.js";
import type { LookupOptions } from "../../types/config/index.js";
import { ConfigError } from "../../utils/errors.js";
import { assertZipPoolLengths } from "../run/variants.js";
import {
  ensureGformLayout,
  formsLibraryDir,
  getGformHome,
  historyFile,
  safeSegment,
} from "../../paths/home.js";
import { assertFormNameAllowed } from "../../shared/forms/names.js";
import { clearArtifacts, listArtifactEntries } from "../artifacts/artifacts.js";
import { readHistory, rewriteHistory } from "../artifacts/history.js";
import { clearAllAuthProfiles, listAuthProfiles } from "../browser/profiles.js";
import type { CleanPreview } from "../../types/library/index.js";

function findFormFileInDir(dir: string, bare: string): string | null {
  for (const ext of [".yaml", ".yml"]) {
    const path = join(dir, `${bare}${ext}`);
    if (existsSync(path)) return path;
  }
  return null;
}

function rewriteYamlName(filePath: string, newName: string): void {
  const raw = readFileSync(filePath, "utf8");
  const doc = parseDocument(raw);
  doc.set("name", newName);
  // Stamp header only — body options / steps (incl. any policy-ish fields) stay intact.
  writeFileSync(filePath, stampFormYaml(String(doc)), "utf8");
}

/** Rename form YAML in the global library and, if present, cwd ./forms twin. */
export function renameForm(opts: {
  from: string;
  to: string;
  force?: boolean;
  cwd?: string;
}): { from: string; to: string; renamed: string[] } {
  ensureGformLayout();
  const fromBare = opts.from.replace(/\.(ya?ml)$/i, "");
  const toBare = safeSegment(opts.to.replace(/\.(ya?ml)$/i, ""));
  if (!toBare) throw new ConfigError(`Invalid rename target: "${opts.to}"`);
  assertFormNameAllowed(toBare);
  if (fromBare === toBare) {
    throw new ConfigError(`Source and target names are the same: ${toBare}`);
  }

  const cwd = opts.cwd ?? process.cwd();
  const libDir = formsLibraryDir();
  const cwdForms = resolve(cwd, "forms");

  const libSrc = findFormFileInDir(libDir, fromBare);
  const cwdSrc = findFormFileInDir(cwdForms, fromBare);

  if (!libSrc && !cwdSrc) {
    throw new ConfigError(
      `Form "${fromBare}" not found in library (${libDir}) or ${cwdForms}`,
    );
  }

  const renamed: string[] = [];

  const plan: Array<{ src: string; dest: string }> = [];
  if (libSrc) {
    const ext = libSrc.endsWith(".yml") ? ".yml" : ".yaml";
    plan.push({ src: libSrc, dest: join(libDir, `${toBare}${ext}`) });
  }
  if (cwdSrc) {
    const ext = cwdSrc.endsWith(".yml") ? ".yml" : ".yaml";
    plan.push({ src: cwdSrc, dest: join(cwdForms, `${toBare}${ext}`) });
  }

  for (const { dest } of plan) {
    if (existsSync(dest) && !opts.force) {
      throw new ConfigError(
        `Refusing to overwrite ${dest} (pass --force)`,
      );
    }
  }

  for (const { src, dest } of plan) {
    if (existsSync(dest) && opts.force) rmSync(dest);
    renameSync(src, dest);
    rewriteYamlName(dest, toBare);
    loadFormConfig(dest);
    renamed.push(dest);
  }

  return { from: fromBare, to: toBare, renamed };
}

export function addFormToLibrary(opts: {
  source: string;
  saveAs?: string;
  force?: boolean;
  lookup?: LookupOptions;
}): { name: string; path: string } {
  ensureGformLayout();
  const sourcePath = resolveFormPath(opts.source, opts.lookup);
  loadFormConfig(sourcePath, opts.lookup);

  const stem =
    opts.saveAs?.replace(/\.(ya?ml)$/i, "") ??
    basename(sourcePath).replace(/\.(ya?ml)$/i, "");
  const name = safeSegment(stem);
  if (!name) throw new ConfigError("Invalid --save-as name");
  assertFormNameAllowed(name);

  const dest = join(formsLibraryDir(), `${name}.yaml`);
  if (existsSync(dest) && !opts.force) {
    throw new ConfigError(
      `Form already exists in library: ${dest} (pass --force to overwrite)`,
    );
  }

  mkdirSync(formsLibraryDir(), { recursive: true });
  copyFileSync(sourcePath, dest);
  loadFormConfig(dest);
  return { name, path: dest };
}

export function verifyForm(
  target: string | undefined,
  lookup: LookupOptions = {},
): Array<{ name: string; path: string; ok: boolean; error?: string }> {
  ensureGformLayout();
  const results: Array<{ name: string; path: string; ok: boolean; error?: string }> = [];

  if (target) {
    try {
      const path = resolveFormPath(target, lookup);
      const config = loadFormConfig(path, lookup);
      assertZipPoolLengths(config);
      results.push({ name: config.name, path, ok: true });
    } catch (error) {
      results.push({
        name: target,
        path: target,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
    return results;
  }

  const lib = formsLibraryDir();
  if (!existsSync(lib)) return results;
  for (const file of readdirSync(lib)) {
    if (!/\.ya?ml$/i.test(file) || file.startsWith("_")) continue;
    const path = join(lib, file);
    try {
      const config = loadFormConfig(path);
      assertZipPoolLengths(config);
      results.push({ name: config.name, path, ok: true });
    } catch (error) {
      results.push({
        name: file,
        path,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return results;
}

export function previewLibraryForms(): Array<{
  name: string;
  path: string;
  steps: number;
  bytes: number;
  mtime: string;
}> {
  ensureGformLayout();
  const lib = formsLibraryDir();
  const out: Array<{
    name: string;
    path: string;
    steps: number;
    bytes: number;
    mtime: string;
  }> = [];
  if (!existsSync(lib)) return out;
  for (const file of readdirSync(lib)) {
    if (!/\.ya?ml$/i.test(file) || file.startsWith("_")) continue;
    const path = join(lib, file);
    const st = statSync(path);
    let steps = 0;
    try {
      steps = loadFormConfig(path).steps.length;
    } catch {
      steps = -1;
    }
    out.push({
      name: file.replace(/\.(ya?ml)$/i, ""),
      path,
      steps,
      bytes: st.size,
      mtime: st.mtime.toISOString(),
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export function deleteLibraryForm(name: string): string {
  ensureGformLayout();
  const bare = name.replace(/\.(ya?ml)$/i, "");
  const lib = formsLibraryDir();
  for (const ext of [".yaml", ".yml"]) {
    const path = join(lib, `${bare}${ext}`);
    if (existsSync(path)) {
      rmSync(path);
      return path;
    }
  }
  throw new ConfigError(
    `Form "${bare}" not found in library ${lib}. Only global library forms can be deleted.`,
  );
}

export function deleteAllLibraryForms(): string[] {
  const preview = previewLibraryForms();
  const removed: string[] = [];
  for (const item of preview) {
    rmSync(item.path);
    removed.push(item.path);
  }
  return removed;
}

export function cleanPreview(opts?: { olderThanDays?: number }): CleanPreview {
  ensureGformLayout();
  const home = getGformHome();
  const profiles = listAuthProfiles(home);
  let artifacts = listArtifactEntries(home);
  if (opts?.olderThanDays != null && Number.isFinite(opts.olderThanDays)) {
    const cutoff = Date.now() - opts.olderThanDays * 24 * 60 * 60 * 1000;
    artifacts = artifacts.filter((a) => a.mtimeMs < cutoff);
  }
  const history = readHistory();
  return {
    home,
    artifacts,
    historyLines: history.length,
    historySample: history.slice(-12).reverse(),
    authExists: profiles.length > 0,
    authProfiles: profiles.map((p) => p.name),
  };
}

export function cleanArtifacts(opts: {
  yes: boolean;
  olderThanDays?: number;
  /** Delete stale-running / live artifacts anyway. */
  force?: boolean;
}): {
  removed: string[];
  kept: string[];
  skippedLive: string[];
} {
  if (!opts.yes) {
    throw new ConfigError("Refusing to clean artifacts without --yes (preview first).");
  }
  const olderThanMs =
    opts.olderThanDays != null ? opts.olderThanDays * 24 * 60 * 60 * 1000 : undefined;
  return clearArtifacts({
    olderThanMs,
    dryRun: false,
    force: opts.force,
  });
}

export function cleanHistory(opts: { yes: boolean }): number {
  if (!opts.yes) {
    throw new ConfigError("Refusing to clean history without --yes.");
  }
  const count = readHistory().length;
  rewriteHistory([]);
  writeFileSync(historyFile(), "", "utf8");
  return count;
}

export function cleanAuth(opts: { yes: boolean }): number {
  if (!opts.yes) {
    throw new ConfigError("Refusing to clean auth without --yes.");
  }
  return clearAllAuthProfiles();
}
