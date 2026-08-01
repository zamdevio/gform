/**
 * Auth profile store — `$GFORM_HOME/auth/{active.json,profiles/<name>/}`.
 * No legacy google.json paths; this is the only layout.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { ConfigError } from "../../utils/errors.js";
import { localIso } from "../../utils/time.js";
import {
  authActiveFile,
  authDir,
  authProfileDir,
  authProfileMetaPath,
  authProfileStoragePath,
  authProfilesDir,
  ensureGformLayout,
  getGformHome,
  safeSegment,
} from "../../paths/home.js";
import type { AuthActiveFile, AuthProfileInfo, AuthProfileMeta } from "../../types/auth/index.js";

function assertProfileName(name: string): string {
  const seg = safeSegment(name.trim());
  if (!seg || seg === "run") {
    throw new ConfigError(`Invalid auth profile name: ${name}`);
  }
  if (seg !== name.trim()) {
    throw new ConfigError(
      `Invalid auth profile name "${name}" (use letters, numbers, . _ -). Suggested: ${seg}`,
    );
  }
  return seg;
}

function readJsonFile<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

function writeJson(path: string, value: unknown): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function ensureAuthLayout(home = getGformHome()): void {
  ensureGformLayout(home);
  mkdirSync(authProfilesDir(home), { recursive: true });
}

export function listAuthProfiles(home = getGformHome()): AuthProfileInfo[] {
  ensureAuthLayout(home);
  const active = getActiveAuthProfileName(home);
  const root = authProfilesDir(home);
  if (!existsSync(root)) return [];
  const out: AuthProfileInfo[] = [];
  for (const name of readdirSync(root)) {
    const storagePath = authProfileStoragePath(name, home);
    if (!existsSync(storagePath)) continue;
    const meta =
      readJsonFile<AuthProfileMeta>(authProfileMetaPath(name, home)) ??
      ({
        name,
        createdAt: "",
        updatedAt: "",
        lastVerifiedAt: null,
      } satisfies AuthProfileMeta);
    out.push({
      ...meta,
      name,
      storagePath,
      active: active === name,
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export function getActiveAuthProfileName(home = getGformHome()): string | null {
  ensureAuthLayout(home);
  const data = readJsonFile<AuthActiveFile>(authActiveFile(home));
  const name = data?.profile?.trim();
  if (!name) return null;
  if (!existsSync(authProfileStoragePath(name, home))) return null;
  return name;
}

function assertStorageLooksValid(storagePath: string, profile: string): void {
  let raw: string;
  try {
    raw = readFileSync(storagePath, "utf8");
  } catch {
    throw new ConfigError(
      `Auth profile "${profile}" storage unreadable at ${storagePath}. Re-run: gform auth create ${profile}`,
    );
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ConfigError(
      `Auth profile "${profile}" has corrupt storage.json. Delete it and re-run: gform auth create ${profile}`,
    );
  }
  if (!data || typeof data !== "object") {
    throw new ConfigError(
      `Auth profile "${profile}" storage.json is invalid. Re-run: gform auth create ${profile}`,
    );
  }
}

export function resolveAuthStoragePath(
  profile?: string,
  home = getGformHome(),
): { profile: string; storagePath: string } {
  ensureAuthLayout(home);
  const name = profile?.trim() || getActiveAuthProfileName(home);
  if (!name) {
    throw new ConfigError(
      "No auth profile selected. Run: gform auth create <name> && gform auth activate <name>",
    );
  }
  const storagePath = authProfileStoragePath(name, home);
  if (!existsSync(storagePath)) {
    throw new ConfigError(
      `Auth profile not found: ${name}. Run: gform auth create ${name}`,
    );
  }
  assertStorageLooksValid(storagePath, name);
  return { profile: name, storagePath };
}

/**
 * Resolve which profile to use for a run/verify.
 * Order: explicit name → active → `whenUnresolved` (TTY picker / first / error).
 */
export async function resolveAuthProfileForUse(opts: {
  profile?: string;
  home?: string;
  whenUnresolved?: (
    profiles: AuthProfileInfo[],
  ) => string | Promise<string | undefined>;
}): Promise<{ profile: string; storagePath: string }> {
  const home = opts.home ?? getGformHome();
  ensureAuthLayout(home);
  const explicit = opts.profile?.trim();
  if (explicit) return resolveAuthStoragePath(explicit, home);

  const active = getActiveAuthProfileName(home);
  if (active) return resolveAuthStoragePath(active, home);

  const profiles = listAuthProfiles(home);
  if (!profiles.length) {
    throw new ConfigError(
      "No auth profiles. Run: gform auth create <name>",
    );
  }

  if (opts.whenUnresolved) {
    const picked = await opts.whenUnresolved(profiles);
    if (picked?.trim()) return resolveAuthStoragePath(picked.trim(), home);
  }

  throw new ConfigError(
    "No active auth profile. Run: gform auth activate <name>",
  );
}

export function activateAuthProfile(name: string, home = getGformHome()): string {
  ensureAuthLayout(home);
  const seg = assertProfileName(name);
  if (!existsSync(authProfileStoragePath(seg, home))) {
    throw new ConfigError(`Auth profile not found: ${seg}`);
  }
  writeJson(authActiveFile(home), { profile: seg } satisfies AuthActiveFile);
  return seg;
}

/** Find another profile already bound to this Google account email. */
export function findProfileByAccountEmail(
  email: string,
  opts?: { exclude?: string; home?: string },
): AuthProfileInfo | null {
  const needle = email.trim().toLowerCase();
  if (!needle) return null;
  const home = opts?.home ?? getGformHome();
  for (const p of listAuthProfiles(home)) {
    if (opts?.exclude && p.name === opts.exclude) continue;
    if (p.accountEmail?.trim().toLowerCase() === needle) return p;
  }
  return null;
}

export function writeAuthProfileMeta(
  name: string,
  patch: Partial<AuthProfileMeta>,
  home = getGformHome(),
): AuthProfileMeta {
  const seg = assertProfileName(name);
  const path = authProfileMetaPath(seg, home);
  const prev =
    readJsonFile<AuthProfileMeta>(path) ??
    ({
      name: seg,
      createdAt: localIso(),
      updatedAt: localIso(),
      lastVerifiedAt: null,
    } satisfies AuthProfileMeta);
  const next: AuthProfileMeta = {
    ...prev,
    ...patch,
    name: seg,
    updatedAt: localIso(),
  };
  writeJson(path, next);
  return next;
}

export function deleteAuthProfile(name: string, home = getGformHome()): void {
  ensureAuthLayout(home);
  const seg = assertProfileName(name);
  const dir = authProfileDir(seg, home);
  if (!existsSync(dir)) {
    throw new ConfigError(`Auth profile not found: ${seg}`);
  }
  rmSync(dir, { recursive: true, force: true });
  if (getActiveAuthProfileName(home) === seg) {
    if (existsSync(authActiveFile(home))) rmSync(authActiveFile(home));
  }
}

export function clearAllAuthProfiles(home = getGformHome()): number {
  ensureAuthLayout(home);
  const profiles = listAuthProfiles(home);
  for (const p of profiles) {
    rmSync(authProfileDir(p.name, home), { recursive: true, force: true });
  }
  if (existsSync(authActiveFile(home))) rmSync(authActiveFile(home));
  // Best-effort: drop stray files under auth/ (never profiles layout).
  void authDir(home);
  return profiles.length;
}

export function profileCount(home = getGformHome()): number {
  return listAuthProfiles(home).length;
}
