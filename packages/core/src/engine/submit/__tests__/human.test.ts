import { describe, expect, it } from "vitest";
import {
  assistHeadedRequiredMessage,
  canAssistHuman,
  canAssistRun,
} from "../human.js";

describe("canAssistRun", () => {
  it("never assists when headless", () => {
    expect(canAssistRun({ headed: false, assist: true })).toBe(false);
    expect(canAssistRun({ headed: undefined, assist: true })).toBe(false);
    expect(canAssistRun({ assist: true })).toBe(false);
  });

  it("defers to canAssistHuman when headed", () => {
    // headed alone is not enough without a TTY; canAssistHuman gates stdin.
    const headedOff = canAssistRun({ headed: true, assist: false });
    expect(headedOff).toBe(false);
    // When assist is explicitly false, never.
    expect(canAssistHuman(false)).toBe(false);
  });

  it("assistHeadedRequiredMessage points at --headed", () => {
    expect(assistHeadedRequiredMessage(`file "Document"`)).toMatch(/--headed/);
    expect(assistHeadedRequiredMessage("pause")).toMatch(/never pauses/);
  });
});
