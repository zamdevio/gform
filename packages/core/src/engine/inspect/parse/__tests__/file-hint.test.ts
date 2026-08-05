import { describe, expect, it } from "vitest";
import {
  extractFileUploadHints,
  parseFileUploadHintLine,
} from "../file-hint.js";

describe("parseFileUploadHintLine", () => {
  it("parses count, categories, and Max N MB", () => {
    const parsed = parseFileUploadHintLine(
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
