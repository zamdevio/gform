import { createHash } from "node:crypto";
import { mimeFromExtension, extnameLower } from "./accept.js";

/** Sniff mime from magic bytes; fall back to extension. */
export function sniffMime(bytes: Uint8Array, filename?: string): string {
  if (bytes.length >= 5) {
    const head = String.fromCharCode(...bytes.subarray(0, 5));
    if (head.startsWith("%PDF")) return "application/pdf";
  }
  if (bytes.length >= 8) {
    // PNG
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return "image/png";
    }
  }
  if (bytes.length >= 3) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return "image/jpeg";
    }
  }
  if (bytes.length >= 6) {
    const gif = String.fromCharCode(...bytes.subarray(0, 6));
    if (gif.startsWith("GIF87a") || gif.startsWith("GIF89a")) return "image/gif";
  }
  if (bytes.length >= 12) {
    const riff = String.fromCharCode(...bytes.subarray(0, 4));
    const webp = String.fromCharCode(...bytes.subarray(8, 12));
    if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  }
  if (bytes.length >= 4) {
    const pk = String.fromCharCode(bytes[0]!, bytes[1]!);
    if (pk === "PK") {
      // zip-based office — prefer extension
      const fromExt = filename ? mimeFromExtension(filename) : undefined;
      if (fromExt) return fromExt;
      return "application/zip";
    }
  }

  const fromExt = filename ? mimeFromExtension(filename) : undefined;
  if (fromExt) return fromExt;
  return "application/octet-stream";
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function safeContentFilename(source: string, sha256: string): string {
  const base = source.split(/[/\\?#]/).filter(Boolean).pop() ?? "file";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80);
  const ext = extnameLower(cleaned);
  if (cleaned && cleaned !== "-" && ext) return cleaned;
  return `${sha256.slice(0, 12)}${ext || ""}`;
}
