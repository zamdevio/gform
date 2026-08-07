import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import type { HostKind } from "../types/system/index.js";
import { detectHost } from "../system/host.js";

/** Injectable inputs for tests — production callers use {@link getGformHome}. */
export type ResolveGformHomeInput = {
  env?: NodeJS.Dict<string | undefined>;
  /** Override `os.homedir()`. */
  userHome?: string;
  /** Override {@link detectHost}. */
  host?: HostKind;
};

/**
 * Resolve data home without caching at module load.
 *
 * Precedence:
 * 1. `GFORM_HOME`
 * 2. `XDG_DATA_HOME/gform` (when set)
 * 3. Native OS default (Linux/WSL XDG-shaped; macOS Application Support; Windows LOCALAPPDATA)
 *
 * WSL always uses the Linux user home for data — never the Windows profile (`hostHome()`).
 */
export function resolveGformHome(input: ResolveGformHomeInput = {}): string {
  const env = input.env ?? process.env;
  const raw = env.GFORM_HOME?.trim();
  if (raw) return resolve(raw);

  const xdg = env.XDG_DATA_HOME?.trim();
  if (xdg) return resolve(xdg, "gform");

  const userHome = input.userHome ?? homedir();
  const host = input.host ?? detectHost();
  return resolve(nativeDefaultHome(host, userHome, env));
}

/** Resolved once per call; missing/empty GFORM_HOME heals to the native default. */
export function getGformHome(): string {
  return resolveGformHome();
}

function nativeDefaultHome(
  host: HostKind,
  userHome: string,
  env: NodeJS.Dict<string | undefined>,
): string {
  switch (host) {
    case "macos":
      return join(userHome, "Library", "Application Support", "gform");
    case "windows": {
      const local = env.LOCALAPPDATA?.trim();
      if (local) return join(local, "gform");
      return join(userHome, "AppData", "Local", "gform");
    }
    case "wsl":
    case "linux":
    default:
      // WSL: Linux distro home only — do not follow hostHome()/Windows profile.
      return join(userHome, ".local", "share", "gform");
  }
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

/** CLI cache / throttle (version check) — not forms or run artifacts. */
export function stateDir(home = getGformHome()): string {
  return join(home, "state");
}

/** Remote/local file content cache (`content/` module). */
export function contentCacheDir(home = getGformHome()): string {
  return join(home, "cache", "files");
}

export function versionStateFile(home = getGformHome()): string {
  return join(stateDir(home), "version.json");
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
    stateDir(home),
    contentCacheDir(home),
  ]) {
    mkdirSync(dir, { recursive: true });
  }
  if (!existsSync(historyFile(home))) {
    writeFileSync(historyFile(home), "", "utf8");
  }
}

export function safeSegment(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "run"
  );
}
