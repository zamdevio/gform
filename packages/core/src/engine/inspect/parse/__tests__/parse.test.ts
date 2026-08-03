import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  inspectionFromModel,
  parseFormModel,
  parseFbPublicLoadData,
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

  it("reads collect-email mode from FB form[10][6]", () => {
    const feedback = parseFbPublicLoadData(loadFixture("feedback"));
    const register = parseFbPublicLoadData(loadFixture("register"));
    expect(readCollectEmailMode(feedback)).toBe(1);
    expect(readCollectEmailMode(register)).toBe(2);
  });
});
