import { pathToFileURL } from "node:url";
import { hyperlink, supportsOsc8 } from "./osc8.js";

/** Absolute path → `file://` URL (safe encoding). */
export function toFileUrl(absPath: string): string {
  return pathToFileURL(absPath).href;
}

/** Clickable path label (defaults to the path string). */
export function linkPath(absPath: string, label?: string): string {
  if (!absPath) return label ?? absPath;
  return hyperlink(label ?? absPath, toFileUrl(absPath));
}

/** Clickable URL label (defaults to the full URL string — never truncate). */
export function linkUrl(url: string, label?: string): string {
  if (!url) return label ?? url;
  return hyperlink(label ?? url, url);
}

/**
 * Wrap bare `http(s)://…` spans in OSC-8.
 * Skips text that already contains OSC-8. Peels trailing punctuation.
 */
export function linkifyHttpUrls(text: string): string {
  if (!text || text.includes("\u001b]8;;")) return text;
  return text.replace(/https?:\/\/[^\s<>"'\\\u001b]+/g, (raw) => {
    let url = raw;
    let suffix = "";
    while (/[),.;:!?]$/.test(url)) {
      suffix = `${url.slice(-1)}${suffix}`;
      url = url.slice(0, -1);
    }
    if (!url) return raw;
    return `${linkUrl(url)}${suffix}`;
  });
}

export { hyperlink, supportsOsc8 };
