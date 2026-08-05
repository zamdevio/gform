import { describe, expect, it } from "vitest";
import { matchAccept, effectiveAccept, normalizeAcceptToken } from "../accept.js";

describe("normalizeAcceptToken", () => {
  it("expands pdf category", () => {
    expect(normalizeAcceptToken("PDF")).toEqual(
      expect.arrayContaining(["pdf", "application/pdf"]),
    );
  });

  it("keeps mime and .ext", () => {
    expect(normalizeAcceptToken("image/png")).toEqual(["image/png"]);
    expect(normalizeAcceptToken(".png")).toEqual(
      expect.arrayContaining([".png", "image/png"]),
    );
  });

  it("expands bare extensions like pptx/docx", () => {
    expect(normalizeAcceptToken("pptx")).toEqual(
      expect.arrayContaining([
        ".pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ]),
    );
    expect(normalizeAcceptToken("docx")).toEqual(
      expect.arrayContaining([
        ".docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ]),
    );
  });
});

describe("effectiveAccept", () => {
  it("YAML overrides live", () => {
    expect(effectiveAccept(["pdf"], ["image", "pdf"])).toEqual(
      expect.arrayContaining(["pdf", "application/pdf"]),
    );
    expect(effectiveAccept(["pdf"], ["image", "pdf"]).some((t) => t === "image" || t.startsWith("image/"))).toBe(
      false,
    );
  });

  it("falls back to live when YAML empty", () => {
    const eff = effectiveAccept(undefined, ["image"]);
    expect(eff.some((t) => t === "image" || t.startsWith("image/"))).toBe(true);
  });
});

describe("matchAccept", () => {
  it("allows any when no accept", () => {
    expect(matchAccept({ mime: "application/pdf" }).ok).toBe(true);
  });

  it("matches pdf accept", () => {
    expect(
      matchAccept({ mime: "application/pdf", yamlAccept: ["pdf"] }).ok,
    ).toBe(true);
  });

  it("rejects image against pdf accept", () => {
    const r = matchAccept({
      mime: "image/png",
      yamlAccept: ["pdf"],
      filename: "shot.png",
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/image\/png/);
  });

  it("matches image category", () => {
    expect(
      matchAccept({ mime: "image/jpeg", liveAccept: ["image"] }).ok,
    ).toBe(true);
  });

  it("matches bare pptx accept against OOXML presentation mime", () => {
    const mime =
      "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    expect(matchAccept({ mime, yamlAccept: ["pptx"] }).ok).toBe(true);
    expect(matchAccept({ mime, yamlAccept: [".pptx"] }).ok).toBe(true);
    expect(matchAccept({ mime, yamlAccept: ["presentation"] }).ok).toBe(true);
  });

  it("includes live accept in reject reason when YAML is narrow", () => {
    const r = matchAccept({
      mime: "image/png",
      yamlAccept: ["pdf"],
      liveAccept: ["pdf", "image", "presentation"],
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/live form allows/);
    expect(r.reason).toMatch(/image/);
  });
});
