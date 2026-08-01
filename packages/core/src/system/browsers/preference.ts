import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import {
  browsersDefaultFile,
  browsersDir,
  ensureGformLayout,
} from "../../paths/home.js";
import { BROWSER_OPEN_IDS } from "../../shared/constants/index.js";
import type { BrowserDefaultFile, BrowserOpenId } from "../../types/system/index.js";
import { ConfigError } from "../../utils/errors.js";
import { localIso } from "../../utils/time.js";

export function parseBrowserOpenId(raw: string): BrowserOpenId {
  const id = raw.trim().toLowerCase();
  if ((BROWSER_OPEN_IDS as readonly string[]).includes(id)) {
    return id as BrowserOpenId;
  }
  throw new ConfigError(
    `Unknown browser id: ${raw}. Use one of: ${BROWSER_OPEN_IDS.join(", ")}`,
  );
}

export function getDefaultBrowserId(): BrowserOpenId | null {
  const path = browsersDefaultFile();
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as BrowserDefaultFile;
    if (!parsed?.id || !(BROWSER_OPEN_IDS as readonly string[]).includes(parsed.id)) {
      return null;
    }
    return parsed.id;
  } catch {
    return null;
  }
}

export function getDefaultBrowserFile(): BrowserDefaultFile | null {
  const id = getDefaultBrowserId();
  if (!id) return null;
  const path = browsersDefaultFile();
  try {
    return JSON.parse(readFileSync(path, "utf8")) as BrowserDefaultFile;
  } catch {
    return { id, updatedAt: "" };
  }
}

export function setDefaultBrowserId(id: BrowserOpenId): BrowserDefaultFile {
  ensureGformLayout();
  mkdirSync(browsersDir(), { recursive: true });
  const file: BrowserDefaultFile = { id, updatedAt: localIso() };
  writeFileSync(browsersDefaultFile(), `${JSON.stringify(file, null, 2)}\n`, "utf8");
  return file;
}

export function clearDefaultBrowserId(): boolean {
  const path = browsersDefaultFile();
  if (!existsSync(path)) return false;
  unlinkSync(path);
  return true;
}
