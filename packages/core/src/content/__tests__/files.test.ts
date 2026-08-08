import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  addToFilesLibrary,
  filesLibraryName,
  isFilesLibraryRef,
  listFilesLibrary,
  removeFromFilesLibrary,
  resolveContent,
  resolveFilesLibraryPath,
} from "../index.js";
import { FILES_LIBRARY_PREFIX } from "../../shared/constants/index.js";

describe("files library prefix", () => {
  it("detects files: refs", () => {
    expect(isFilesLibraryRef("files:resume.pdf")).toBe(true);
    expect(isFilesLibraryRef("FILES:x")).toBe(true);
    expect(isFilesLibraryRef("./files/resume.pdf")).toBe(false);
  });

  it("rejects traversal in files: names", () => {
    expect(() => filesLibraryName("files:../etc/passwd")).toThrow(/rejects/);
    expect(() => filesLibraryName("files:a/b.pdf")).toThrow(/rejects/);
    expect(filesLibraryName("files:resume.pdf")).toBe("resume.pdf");
  });

  it("resolves under home/files", () => {
    const home = mkdtempSync(join(tmpdir(), "gform-files-"));
    try {
      const abs = resolveFilesLibraryPath("files:a.txt", home);
      expect(abs).toBe(join(home, "files", "a.txt"));
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("add / list / remove + resolveContent", async () => {
    const home = mkdtempSync(join(tmpdir(), "gform-files-"));
    const srcDir = mkdtempSync(join(tmpdir(), "gform-src-"));
    try {
      const src = join(srcDir, "upload.txt");
      writeFileSync(src, "hello files library\n", "utf8");
      const entry = addToFilesLibrary({ source: src, home });
      expect(entry.name).toBe("upload.txt");
      expect(listFilesLibrary(home).map((e) => e.name)).toEqual(["upload.txt"]);

      const resolved = await resolveContent({
        path: `${FILES_LIBRARY_PREFIX}upload.txt`,
        home,
      });
      expect(resolved.bytes).toBe(entry.bytes);
      expect(resolved.absolutePath).toBe(entry.path);

      removeFromFilesLibrary("upload.txt", home);
      expect(listFilesLibrary(home)).toEqual([]);
    } finally {
      rmSync(home, { recursive: true, force: true });
      rmSync(srcDir, { recursive: true, force: true });
    }
  });
});
