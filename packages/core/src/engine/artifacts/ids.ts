import { existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { artifactsDir, getGformHome } from "../../paths/home.js";

const HEX_ID_RE = /^[0-9a-f]{16}$/;

/** 16 lowercase hex chars (8 random bytes). */
export function newArtifactId(home = getGformHome()): string {
  const root = artifactsDir(home);
  for (let i = 0; i < 8; i += 1) {
    const id = randomBytes(8).toString("hex");
    if (!existsSync(join(root, id))) return id;
  }
  // Astronomically unlikely; still unique vs empty collision loop.
  return randomBytes(8).toString("hex");
}

export function isHexArtifactId(id: string): boolean {
  return HEX_ID_RE.test(id);
}

/** Parse `id`, `id/r01`, or `id:r01`. */
export function parseArtifactRef(raw: string): { id: string; child?: string } {
  const norm = raw.trim().replace(/\\/g, "/");
  const m = norm.match(/^([^/:]+)[/:]([rR]\d{1,3})$/);
  if (m) {
    return { id: m[1]!, child: m[2]!.toLowerCase() };
  }
  return { id: norm };
}
