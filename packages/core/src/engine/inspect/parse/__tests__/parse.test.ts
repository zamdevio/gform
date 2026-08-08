import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  inspectionFromModel,
  parseFormModel,
  parseFbPublicLoadData,
  parseFormItems,
  parseFileUploadAccept,
  readCollectEmailMode,
} from "../index.js";

const fixturesDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function loadFixture(name: string): string {
  return readFileSync(join(fixturesDir, `${name}.html`), "utf8");
}

describe("parseFormModel", () => {
  it("maps rating (18) and sections on feedback fixture", () => {
    const html = loadFixture("feedback");
    const model = parseFormModel({
      html,
      url: "https://docs.google.com/forms/d/e/feedback/viewform",
    });
    const view = inspectionFromModel(model);

    expect(model.flags.collectEmail).toBe(false);
    expect(model.flags.collectEmailMode).toBe(1);
    expect(view.typeCounts.rating).toBe(7);
    expect(view.typeCounts.unknown_18).toBeUndefined();
    expect(view.typeCounts.section).toBe(5);
    expect(view.pageCount).toBe(5);
    expect(view.sectionCount).toBe(5);
    expect(
      view.questions.filter((q) => q.type === "rating").every((q) => q.options.length === 5),
    ).toBe(true);
    expect(view.questionCount).toBe(
      view.questions.filter((q) => q.answerable).length,
    );
    expect(view.questions.every((q) => Array.isArray(q.rows))).toBe(true);
  });

  it("maps title (6) and collect-email on register fixture", () => {
    const html = loadFixture("register");
    const model = parseFormModel({
      html,
      url: "https://docs.google.com/forms/d/e/register/viewform",
    });
    const view = inspectionFromModel(model);

    expect(model.flags.collectEmail).toBe(true);
    expect(model.flags.collectEmailMode).toBe(2);
    expect(view.typeCounts.title).toBe(3);
    expect(view.typeCounts.unknown_6).toBeUndefined();
    expect(view.questions.filter((q) => q.type === "title").every((q) => !q.answerable)).toBe(
      true,
    );
    expect(model.notes.some((n) => /Collects respondent email/i.test(n))).toBe(true);
    expect(model.notes.some((n) => /collect-email.*NOT exposed/i.test(n))).toBe(false);
  });

  it("maps section-smoke: all 12 types + checkbox_grid + section descriptions", () => {
    const html = loadFixture("section-smoke");
    const model = parseFormModel({
      html,
      url: "https://docs.google.com/forms/d/e/section-smoke/viewform",
    });
    const view = inspectionFromModel(model);

    expect(view.title).toBe("Section Smoke Test");
    expect(view.pageCount).toBe(4);
    expect(view.sectionCount).toBe(4);

    expect(view.typeCounts.short_text).toBe(1);
    expect(view.typeCounts.paragraph).toBe(1);
    expect(view.typeCounts.multiple_choice).toBe(1);
    expect(view.typeCounts.checkboxes).toBe(1);
    expect(view.typeCounts.dropdown).toBe(1);
    expect(view.typeCounts.file_upload).toBe(1);
    expect(view.typeCounts.linear_scale).toBe(1);
    expect(view.typeCounts.rating).toBe(1);
    expect(view.typeCounts.grid).toBe(1);
    expect(view.typeCounts.checkbox_grid).toBe(1);
    expect(view.typeCounts.date).toBe(1);
    expect(view.typeCounts.time).toBe(1);

    const sections = view.questions.filter((q) => q.type === "section");
    expect(sections.map((s) => s.title)).toEqual([
      "Section 2",
      "Section 3",
      "Section 4",
    ]);
    expect(sections.map((s) => s.description)).toEqual([
      "Section 2 Description",
      "Section 3 Description",
      "Section 4 Description",
    ]);

    const tick = view.questions.find((q) => q.type === "checkbox_grid");
    expect(tick?.title.trim()).toBe("Question 10");
    expect(tick?.rows).toHaveLength(3);
    expect(tick?.rows.every((r) => r.options.length >= 1)).toBe(true);

    const mcGrid = view.questions.find((q) => q.type === "grid");
    expect(mcGrid?.title.trim()).toBe("Question 9");
  });

  it("reads collect-email mode from FB form[10][6]", () => {
    const feedback = parseFbPublicLoadData(loadFixture("feedback"));
    const register = parseFbPublicLoadData(loadFixture("register"));
    expect(readCollectEmailMode(feedback)).toBe(1);
    expect(readCollectEmailMode(register)).toBe(2);
  });

  it("records go-to-section branches on options", () => {
    // Minimal FB_PUBLIC shape: one MC question with option→page branching
    const data = [
      null,
      [
        null,
        [
          [
            1,
            "Pick a path",
            null,
            2,
            [
              [
                99,
                [
                  ["Alpha", null, 111],
                  ["Beta", null, 222],
                  ["Stay", null, null],
                ],
                1,
              ],
            ],
          ],
        ],
      ],
    ];
    const { items } = parseFormItems(data as unknown[]);
    expect(items).toHaveLength(1);
    expect(items[0]!.branches).toEqual({ Alpha: 111, Beta: 222 });
    expect(items[0]!.options).toEqual(["Alpha", "Beta", "Stay"]);
  });

  it("does not treat file_upload question title as accept category", () => {
    // Live Forms often echo the title in a trailing slot; title "Document"
    // must not become accept: [document].
    const data = [
      null,
      [
        null,
        [
          [
            323965756,
            "Document",
            null,
            13,
            [[1518920778, null, 0]],
            null,
            null,
            null,
            null,
            null,
            null,
            [null, "Document"],
          ],
        ],
      ],
    ];
    const { items } = parseFormItems(data as unknown[]);
    expect(items).toHaveLength(1);
    expect(items[0]!.type).toBe("file_upload");
    expect(items[0]!.accept).toEqual([]);
  });

  it("parses dense file accept category arrays when present", () => {
    const item = [
      1,
      "Upload",
      null,
      13,
      [[1, null, 0]],
      ["pdf", "presentation", "image"],
    ];
    expect(parseFileUploadAccept(item)).toEqual([
      "pdf",
      "presentation",
      "image",
    ]);
  });
});
