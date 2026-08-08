import { describe, expect, it } from "vitest";
import {
  normalizeDateValue,
  parseClockValue,
  parseDateParts,
  splitQuestionTitle,
} from "../question.js";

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

describe("parseClockValue", () => {
  it("parses HH:MM", () => {
    expect(parseClockValue("09:30")).toEqual({ hour: "09", minute: "30" });
    expect(parseClockValue("9:05")).toEqual({ hour: "09", minute: "05" });
  });

  it("rejects junk", () => {
    expect(parseClockValue("not-a-time")).toBeNull();
    expect(parseClockValue("25:00")).toBeNull();
  });
});

describe("normalizeDateValue", () => {
  it("maps ISO to en-US MM/DD/YYYY", () => {
    expect(normalizeDateValue("2026-01-15", "en-US")).toBe("01/15/2026");
  });

  it("leaves already-local dates alone", () => {
    expect(normalizeDateValue("01/15/2026", "en-US")).toBe("01/15/2026");
  });
});

describe("parseDateParts", () => {
  it("parses ISO and US dates", () => {
    expect(parseDateParts("2026-01-15")).toEqual({
      year: "2026",
      month: "01",
      day: "15",
    });
    expect(parseDateParts("01/15/2026")).toEqual({
      month: "01",
      day: "15",
      year: "2026",
    });
    expect(parseDateParts("nope")).toBeNull();
  });
});
