import { describe, expect, it } from "vitest";
import { sniffMime, sha256Hex } from "../sniff.js";

describe("sniffMime", () => {
  it("detects pdf magic", () => {
    const bytes = new TextEncoder().encode("%PDF-1.4\n...");
    expect(sniffMime(bytes, "x.bin")).toBe("application/pdf");
  });

  it("detects png magic", () => {
    const bytes = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0,
    ]);
    expect(sniffMime(bytes)).toBe("image/png");
  });

  it("falls back to extension", () => {
    expect(sniffMime(new Uint8Array([1, 2, 3]), "notes.txt")).toBe(
      "text/plain",
    );
  });
});

describe("sha256Hex", () => {
  it("hashes stably", () => {
    const a = sha256Hex(new TextEncoder().encode("hello"));
    const b = sha256Hex(new TextEncoder().encode("hello"));
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });
});
