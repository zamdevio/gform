import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { localStamp } from "../utils/time.js";

const DEFAULT_SHARE = join(homedir(), ".local", "share", "gform");

/** Resolved once per process; missing/empty GFORM_HOME heals to XDG default. */
export function getGformHome(): string {
  const raw = process.env.GFORM_HOME?.trim();
  if (raw) return resolve(raw);
  const xdg = process.env.XDG_DATA_HOME?.trim();
  if (xdg) return resolve(xdg, "gform");
  return DEFAULT_SHARE;
}

export function authDir(home = getGformHome()): string {
  return join(home, "auth");
}

export function authProfilesDir(home = getGformHome()): string {
  return join(authDir(home), "profiles");
}

export function authActiveFile(home = getGformHome()): string {
  return join(authDir(home), "active.json");
}

export function authProfileDir(name: string, home = getGformHome()): string {
  return join(authProfilesDir(home), safeSegment(name));
}

export function authProfileStoragePath(name: string, home = getGformHome()): string {
  return join(authProfileDir(name, home), "storage.json");
}

export function authProfileMetaPath(name: string, home = getGformHome()): string {
  return join(authProfileDir(name, home), "meta.json");
}

export function formsLibraryDir(home = getGformHome()): string {
  return join(home, "forms");
}

export function artifactsDir(home = getGformHome()): string {
  return join(home, "artifacts");
}

export function historyFile(home = getGformHome()): string {
  return join(home, "history.jsonl");
}

export function browsersDir(home = getGformHome()): string {
  return join(home, "browsers");
}

/** Preferred Playwright launch target for auth create / `--open` default. */
export function browsersDefaultFile(home = getGformHome()): string {
  return join(browsersDir(home), "default.json");
}

/** Ensure critical dirs exist (self-heal). */
export function ensureGformLayout(home = getGformHome()): void {
  for (const dir of [
    home,
    authDir(home),
    authProfilesDir(home),
    formsLibraryDir(home),
    artifactsDir(home),
    browsersDir(home),
  ]) {
    mkdirSync(dir, { recursive: true });
  }
  if (!existsSync(historyFile(home))) {
    writeFileSync(historyFile(home), "", "utf8");
  }
}

export function stampId(prefix = ""): string {
  const ts = localStamp();
  const rand = Math.random().toString(36).slice(2, 6);
  return prefix ? `${ts}_${prefix}_${rand}` : `${ts}_${rand}`;
}

export function safeSegment(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "run"
  );
}
