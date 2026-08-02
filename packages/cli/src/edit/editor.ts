import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { ConfigError } from "@zamdevio/gform-core";
import { linkPath } from "../shared/link/index.js";
import { logger } from "../shared/logger/index.js";

const DETECT_EDITORS = ["cursor", "code", "nano", "vim"] as const;

function which(bin: string): string | null {
  const result = spawnSync("which", [bin], { encoding: "utf8" });
  if (result.status !== 0) return null;
  const path = result.stdout.trim().split("\n")[0]?.trim();
  return path || null;
}

export function resolveEditor(explicit?: string): string {
  if (explicit?.trim()) return explicit.trim();
  const env = process.env.EDITOR?.trim() || process.env.VISUAL?.trim();
  if (env) return env;
  for (const bin of DETECT_EDITORS) {
    if (which(bin)) return bin;
  }
  throw new ConfigError(
    "No editor found. Set $EDITOR or pass --editor <bin> (e.g. nano, code, cursor).",
  );
}

export function openInEditor(filePath: string, editor?: string): void {
  if (!existsSync(filePath)) {
    throw new ConfigError(`File does not exist: ${filePath}`);
  }
  const bin = resolveEditor(editor);
  logger.info(`Opening ${linkPath(filePath)} with ${bin}`);
  const result = spawnSync(bin, [filePath], {
    stdio: "inherit",
    shell: false,
  });
  if (result.error) {
    throw new ConfigError(`Failed to launch editor "${bin}": ${result.error.message}`);
  }
  if (result.status !== 0 && result.status != null) {
    throw new ConfigError(`Editor "${bin}" exited with code ${result.status}`);
  }
}
