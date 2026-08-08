import { describe, expect, it } from "vitest";
import {
  assistHeadedRequiredMessage,
  assistNeedTip,
  canAssistHuman,
  classifyAssistNeed,
} from "../human.js";

describe("assist human helpers", () => {
  it("canAssistHuman respects override", () => {
    expect(canAssistHuman(true)).toBe(Boolean(process.stdin.isTTY));
    expect(canAssistHuman(false)).toBe(false);
  });

  it("assistHeadedRequiredMessage is kind-aware", () => {
    expect(assistHeadedRequiredMessage(`file "Document"`, "file")).toMatch(
      /source\.type local/,
    );
    expect(assistHeadedRequiredMessage(`fill "Q"`, "fill")).not.toMatch(
      /source\.type/,
    );
    expect(assistHeadedRequiredMessage("pause", "pause")).toMatch(/--headed/);
  });

  it("classifyAssistNeed marks fill misses optional and file assist required", () => {
    expect(
      classifyAssistNeed(`Checkbox "Column 1" not found for "Question 10 — Row 1"`),
    ).toBe("optional");
    expect(
      classifyAssistNeed("no source", { action: "file", hasFileSource: false }),
    ).toBe("required");
    expect(
      classifyAssistNeed("mime fail", { action: "file", hasFileSource: true }),
    ).toBe("optional");
    expect(classifyAssistNeed("pause", { action: "pause" })).toBe("required");
    expect(classifyAssistNeed("Submit failed")).toBe("none");
  });

  it("assistNeedTip keeps file tip off fill optional", () => {
    const tip = assistNeedTip("optional", { label: "Q10", tipKind: "fill" });
    expect(tip).toMatch(/Assist optional/);
    expect(tip).not.toMatch(/source\.type/);
  });
});
