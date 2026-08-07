import { describe, expect, it } from "vitest";
import {
  parseDriveFileId,
  fileStepHasSource,
  effectiveFileSource,
  type EffectiveFileSource,
  type FileSourceType,
} from "../index.js";
import type { Step } from "../../types/index.js";

function fileStep(
  partial: Partial<Extract<Step, { action: "file" }>> & {
    question?: string;
  },
): Extract<Step, { action: "file" }> {
  return {
    action: "file",
    question: partial.question ?? "Doc",
    ...partial,
  };
}

describe("parseDriveFileId", () => {
  const id = "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms";

  it("accepts bare ids", () => {
    expect(parseDriveFileId(id)).toBe(id);
  });

  it("parses /file/d/ links", () => {
    expect(
      parseDriveFileId(
        `https://drive.google.com/file/d/${id}/view?usp=sharing`,
      ),
    ).toBe(id);
  });

  it("parses open?id=", () => {
    expect(
      parseDriveFileId(`https://drive.google.com/open?id=${id}`),
    ).toBe(id);
  });

  it("parses AI Studio / drive_link state=ids share links", () => {
    const state = encodeURIComponent(
      JSON.stringify({
        ids: [id],
        action: "open",
        userId: "118346412215704749905",
        resourceKeys: {},
      }),
    );
    expect(
      parseDriveFileId(
        `https://aistudio.google.com/app/prompts?state=${state}&usp=drive_link`,
      ),
    ).toBe(id);
  });

  it("rejects Docs editor URLs", () => {
    expect(
      parseDriveFileId(
        "https://docs.google.com/document/d/abc123/edit",
      ),
    ).toBeNull();
  });

  it("rejects non-google hosts", () => {
    expect(parseDriveFileId("https://example.com/file/d/abc")).toBeNull();
  });
});

describe("fileStepHasSource / effectiveFileSource", () => {
  it("source.local counts", () => {
    const step = fileStep({
      source: { type: "local", path: "./a.pdf" },
    });
    expect(fileStepHasSource(step)).toBe(true);
    const resolved: EffectiveFileSource | null = effectiveFileSource(step);
    expect(resolved).toEqual({
      type: "local" satisfies FileSourceType,
      path: "./a.pdf",
    });
  });

  it("gdrive id and link both work; id wins", () => {
    const id = "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms";
    const withId = fileStep({
      source: { type: "gdrive", id, link: `https://drive.google.com/file/d/${id}/view` },
    });
    expect(effectiveFileSource(withId)).toMatchObject({ type: "gdrive", id });

    const linkOnly = fileStep({
      source: {
        type: "gdrive",
        link: `https://drive.google.com/file/d/${id}/view`,
      },
    });
    expect(effectiveFileSource(linkOnly)).toMatchObject({ type: "gdrive", id });
  });

  it("pool/urls smoke without source", () => {
    expect(effectiveFileSource(fileStep({ pool: ["./x.pdf"] }))).toEqual({
      type: "local",
      path: "./x.pdf",
    });
    expect(
      effectiveFileSource(
        fileStep({ urls: ["https://example.com/a.png"] }),
      ),
    ).toEqual({
      type: "remote",
      url: "https://example.com/a.png",
    });
  });

  it("assist-only has no source", () => {
    const step = fileStep({});
    expect(fileStepHasSource(step)).toBe(false);
    expect(effectiveFileSource(step)).toBeNull();
  });
});
