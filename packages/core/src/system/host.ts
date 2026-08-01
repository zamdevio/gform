/**
 * Host environment detection — windows / macos / linux / wsl.
 * Used for browser discovery and opening URLs on the right side of the fence.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { HostKind } from "../types/system/index.js";

export function detectHost(): HostKind {
  if (process.platform === "win32") return "windows";
  if (process.platform === "darwin") return "macos";

  if (process.env.WSL_DISTRO_NAME || process.env.WSL_INTEROP) return "wsl";
  try {
    if (existsSync("/proc/version")) {
      const ver = readFileSync("/proc/version", "utf8");
      if (/microsoft|wsl/i.test(ver)) return "wsl";
    }
  } catch {
    // ignore
  }
  return "linux";
}

/** Windows user profile as a WSL path (`/mnt/c/Users/…`), or null. */
export function wslWindowsUserHome(): string | null {
  const env = process.env.USERPROFILE?.trim();
  if (env) {
    const mnt = winPathToWsl(env);
    if (mnt && existsSync(mnt)) return mnt;
  }
  const usersRoot = "/mnt/c/Users";
  if (!existsSync(usersRoot)) return null;
  try {
    const skip = new Set(["Public", "Default", "Default User", "All Users", "desktop.ini"]);
    for (const name of readdirSync(usersRoot)) {
      if (skip.has(name)) continue;
      const home = join(usersRoot, name);
      if (existsSync(join(home, "AppData"))) return home;
    }
  } catch {
    // ignore
  }
  return null;
}

export function winPathToWsl(winPath: string): string | null {
  const m = /^([a-zA-Z]):[\\/](.*)$/.exec(winPath.trim());
  if (!m) return null;
  const drive = m[1]!.toLowerCase();
  const rest = m[2]!.replace(/\\/g, "/");
  return `/mnt/${drive}/${rest}`;
}

export function hostHome(): string {
  if (detectHost() === "wsl") {
    return wslWindowsUserHome() ?? homedir();
  }
  return homedir();
}
