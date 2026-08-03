import { describe, expect, it } from "vitest";
import { splitQuestionTitle } from "../question.js";

describe("splitQuestionTitle", () => {
  it("splits init-style grid titles", () => {
    expect(splitQuestionTitle("Skills — Python")).toEqual({
      heading: "Skills",
      rowHint: "Python",
    });
  });

  it("leaves plain titles alone", () => {
    expect(splitQuestionTitle("Email")).toEqual({
      heading: "Email",
      rowHint: null,
    });
  });

  it("ignores leading/trailing empty halves", () => {
    expect(splitQuestionTitle(" — only")).toEqual({
      heading: " — only",
      rowHint: null,
    });
  });
});
