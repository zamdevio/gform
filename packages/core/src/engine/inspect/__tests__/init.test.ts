import { describe, expect, it } from "vitest";
import { stepsFromInspection } from "../init.js";
import type { FormInspection, InspectQuestion } from "../../../types/inspect/index.js";

function emptyFlags(): FormInspection["flags"] {
  return {
    hasFileUpload: false,
    invisibleCaptchaOnSubmit: null,
    looksClosed: false,
    looksLoginWall: false,
    looksAlreadyResponded: false,
    looksBotCheck: false,
    fillable: true,
    collectEmail: false,
    collectEmailMode: 1,
  };
}

function inspectionOf(...questions: InspectQuestion[]): FormInspection {
  return {
    url: "https://example.test",
    formId: null,
    title: "t",
    description: null,
    questionCount: questions.filter((q) => q.answerable).length,
    pageCount: questions.filter((q) => q.type === "section").length || (questions.length ? 1 : 0),
    sectionCount: questions.filter((q) => q.type === "section").length || (questions.length ? 1 : 0),
    questions,
    typeCounts: {},
    flags: emptyFlags(),
    notes: [],
    unknownTypeCodes: [],
  };
}

function baseQ(
  partial: Partial<InspectQuestion> & Pick<InspectQuestion, "type" | "title">,
): InspectQuestion {
  return {
    id: 1,
    typeCode: 0,
    entryId: 10,
    required: false,
    options: [],
    answerable: true,
    description: null,
    rows: [],
    branches: {},
    subtype: null,
    accept: [],
    maxFiles: null,
    maxBytes: null,
    fileHint: null,
    ...partial,
  };
}

describe("stepsFromInspection (F1)", () => {
  it("scaffolds checkbox_grid as per-row checkbox", () => {
    const yaml = stepsFromInspection(
      inspectionOf(
        baseQ({
          type: "checkbox_grid",
          typeCode: 7,
          title: "Skills",
          rows: [
            {
              entryId: 1,
              label: "Row 1",
              required: true,
              options: ["A", "B"],
              branches: {},
            },
            {
              entryId: 2,
              label: "Row 2",
              required: false,
              options: ["A", "B"],
              branches: {},
            },
          ],
        }),
      ),
    ).join("\n");
    expect(yaml).toContain("action: checkbox");
    expect(yaml).toContain("Skills — Row 1");
    expect(yaml).toContain("Skills — Row 2");
    expect(yaml).not.toMatch(/action: radio[\s\S]*Skills — Row/);
  });

  it("scaffolds dropdown as select with pool", () => {
    const yaml = stepsFromInspection(
      inspectionOf(
        baseQ({
          type: "dropdown",
          typeCode: 3,
          title: "Country",
          options: ["MY", "SG"],
        }),
      ),
    ).join("\n");
    expect(yaml).toContain("action: select");
    expect(yaml).toContain("question: Country");
    expect(yaml).toContain("pool: [MY, SG]");
    expect(yaml).not.toMatch(/action: radio/);
  });

  it("scaffolds rating as radio with pool", () => {
    const yaml = stepsFromInspection(
      inspectionOf(
        baseQ({
          type: "rating",
          typeCode: 18,
          title: "Score",
          options: ["1", "2", "3", "4", "5"],
        }),
      ),
    ).join("\n");
    expect(yaml).toContain("action: radio");
    expect(yaml).toContain('pool: ["1", "2", "3", "4", "5"]');
    expect(yaml).toContain('value: "1"');
  });

  it("skips title chrome as comments only", () => {
    const yaml = stepsFromInspection(
      inspectionOf(
        baseQ({
          type: "title",
          typeCode: 6,
          title: "Team Member 1",
          answerable: false,
          entryId: null,
        }),
      ),
    ).join("\n");
    expect(yaml).toContain("# [title] Team Member 1");
    expect(yaml).not.toContain("action: text");
  });

  it("expands grid rows into one radio step each", () => {
    const yaml = stepsFromInspection(
      inspectionOf(
        baseQ({
          type: "grid",
          typeCode: 7,
          title: "Skills",
          options: ["Yes", "No"],
          rows: [
            {
              entryId: 1,
              label: "Python",
              required: true,
              options: ["Yes", "No"],
              branches: {},
            },
            {
              entryId: 2,
              label: "Rust",
              required: false,
              options: ["Yes", "No"],
              branches: {},
            },
          ],
        }),
      ),
    ).join("\n");
    expect(yaml).toContain("question: Skills — Python");
    expect(yaml).toContain("question: Skills — Rust");
    expect(yaml.match(/action: radio/g)?.length).toBe(2);
  });

  it("scaffolds file_upload as action: file", () => {
    const yaml = stepsFromInspection(
      inspectionOf(
        baseQ({
          type: "file_upload",
          typeCode: 13,
          title: "Resume",
          accept: ["pdf"],
        }),
      ),
    ).join("\n");
    expect(yaml).toContain("action: file");
    expect(yaml).toContain("question: Resume");
    expect(yaml).toContain("accept:");
    expect(yaml).toContain("pdf");
  });

  it("scaffolds date/time as text with format notes", () => {
    const yaml = stepsFromInspection(
      inspectionOf(
        baseQ({ type: "date", typeCode: 9, title: "Day" }),
        baseQ({ type: "time", typeCode: 10, title: "When" }),
      ),
    ).join("\n");
    expect(yaml).toContain("# date");
    expect(yaml).toContain("# time");
    expect(yaml).toContain('value: "2026-01-15"');
    expect(yaml).toContain('value: "09:30"');
  });
});
