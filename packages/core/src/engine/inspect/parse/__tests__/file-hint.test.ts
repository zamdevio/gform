import { describe, expect, it } from "vitest";
import {
  applyFileUploadHint,
  extractFileUploadHints,
  parseFileUploadHintLine,
  type ParsedFileUploadHint,
} from "../index.js";

describe("parseFileUploadHintLine", () => {
  it("parses count, categories, and Max N MB", () => {
    const parsed: ParsedFileUploadHint | null = parseFileUploadHintLine(
      "Upload 1 supported file: PDF, document, drawing, image, presentation or video. Max 10 MB.",
    );
    expect(parsed).toMatchObject({
      maxFiles: 1,
      maxBytes: 10 * 1024 * 1024,
    });
    expect(parsed?.accept).toEqual([
      "document",
      "pdf",
      "presentation",
      "drawing",
      "image",
      "video",
    ]);
  });
});

describe("extractFileUploadHints", () => {
  it("reads jsname=EpCqVb nodes from hydrated HTML", () => {
    const html = `<div id="i30" class="Y01Dsf" jsname="EpCqVb">Upload 1 supported file: PDF, document, drawing, image, presentation or video. Max 10 MB.</div>`;
    const hints = extractFileUploadHints(html);
    expect(hints).toHaveLength(1);
    expect(hints[0]!.maxFiles).toBe(1);
    expect(hints[0]!.accept).toContain("presentation");
    expect(hints[0]!.maxBytes).toBe(10485760);
  });
});

describe("applyFileUploadHint", () => {
  it("merges YAML accept with live hint categories", () => {
    const hint: ParsedFileUploadHint = {
      maxFiles: 1,
      maxBytes: 10 * 1024 * 1024,
      accept: ["pdf", "image"],
      hint: "Upload 1 supported file: PDF or image. Max 10 MB.",
    };
    expect(applyFileUploadHint(["pdf"], hint)).toMatchObject({
      accept: expect.arrayContaining(["pdf", "image"]),
      maxFiles: 1,
      maxBytes: 10 * 1024 * 1024,
    });
  });
});
