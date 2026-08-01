import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, isAbsolute, join, resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { ConfigError } from "../utils/errors.js";
import { ensureGformLayout, formsLibraryDir, getGformHome } from "../paths/home.js";
import { formConfigSchema, type FormConfig } from "./schema.js";
import type { LookupOptions } from "../types/config/index.js";

export type { LookupOptions } from "../types/config/index.js";

const FORM_EXTS = new Set([".yaml", ".yml"]);

function isPathLike(value: string): boolean {
  return (
    isAbsolute(value) ||
    value.includes("/") ||
    value.includes("\\") ||
    /\.ya?ml$/i.test(value)
  );
}

function isExistingDir(dir: string): boolean {
  return existsSync(dir) && statSync(dir).isDirectory();
}

function listYamlInDir(dir: string): string[] {
  if (!isExistingDir(dir)) return [];
  return readdirSync(dir)
    .filter((name) => FORM_EXTS.has(extname(name)) && !name.startsWith("_"))
    .map((name) => join(dir, name))
    .sort();
}

function pushIfExists(dirs: string[], dir: string): void {
  const resolved = resolve(dir);
  if (isExistingDir(resolved)) dirs.push(resolved);
}

/** Ordered search roots for name lookup. Missing dirs (e.g. cwd/forms) are skipped. */
export function formSearchDirs(opts: LookupOptions = {}): string[] {
  const cwd = opts.cwd ?? process.cwd();
  ensureGformLayout();
  const dirs: string[] = [];

  if (opts.formsDir?.trim()) {
    pushIfExists(dirs, resolve(cwd, opts.formsDir.trim()));
  } else if (process.env.GFORM_FORMS_DIR?.trim()) {
    pushIfExists(dirs, resolve(cwd, process.env.GFORM_FORMS_DIR.trim()));
  }

  pushIfExists(dirs, resolve(cwd, "forms"));
  pushIfExists(dirs, formsLibraryDir(getGformHome()));

  return [...new Set(dirs)];
}

export function resolveFormPath(
  nameOrPath: string,
  opts: LookupOptions = {},
): string {
  const cwd = opts.cwd ?? process.cwd();

  if (isPathLike(nameOrPath)) {
    const filePath = resolve(cwd, nameOrPath);
    if (!existsSync(filePath)) {
      throw new ConfigError(`Form config file does not exist: ${filePath}`);
    }
    return filePath;
  }

  const bare = nameOrPath.replace(/\.(ya?ml)$/i, "");
  const searched: string[] = [];
  const roots = formSearchDirs(opts);

  for (const dir of roots) {
    for (const ext of [".yaml", ".yml"]) {
      const candidate = join(dir, `${bare}${ext}`);
      searched.push(candidate);
      if (existsSync(candidate)) return candidate;
    }
  }

  const rootNote =
    roots.length === 0
      ? " (no form directories found — create $GFORM_HOME/forms or ./forms)"
      : "";

  throw new ConfigError(
    `Form not found: "${nameOrPath}". Searched${rootNote}:\n${
      searched.length
        ? searched.map((s) => `  - ${s}`).join("\n")
        : "  (nothing)"
    }`,
  );
}

export function loadFormConfig(
  nameOrPath: string,
  opts: LookupOptions = {},
): FormConfig {
  const filePath = resolveFormPath(nameOrPath, opts);
  let raw: unknown;
  try {
    raw = parseYaml(readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new ConfigError(`Failed to parse YAML: ${filePath}`, { cause: error });
  }

  const result = formConfigSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new ConfigError(`Invalid form config (${basename(filePath)}):\n${details}`);
  }

  return result.data;
}

/** List forms visible via search path (name → first winning file). */
export function listResolvableForms(opts: LookupOptions = {}): Array<{
  name: string;
  path: string;
  source: string;
}> {
  const seen = new Set<string>();
  const out: Array<{ name: string; path: string; source: string }> = [];

  for (const dir of formSearchDirs(opts)) {
    for (const file of listYamlInDir(dir)) {
      const name = basename(file).replace(/\.(ya?ml)$/i, "");
      if (seen.has(name)) continue;
      seen.add(name);
      out.push({ name, path: file, source: dir });
    }
  }

  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export function listLibraryForms(home = getGformHome()): string[] {
  return listYamlInDir(formsLibraryDir(home));
}

export function formsDir(cwd = process.cwd()): string {
  return resolve(cwd, "forms");
}

export function listFormFiles(cwd = process.cwd()): string[] {
  return listYamlInDir(formsDir(cwd));
}
