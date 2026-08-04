import { describe, expect, it } from "vitest";
import {
  assistAdvancedMessage,
  isAssistPageDead,
} from "../page-state.js";
import type { AssistPageState } from "../../../types/submit/index.js";

describe("assist page state", () => {
  it("treats submitted/closed/already/login as dead", () => {
    expect(isAssistPageDead("submitted")).toBe(true);
    expect(isAssistPageDead("closed")).toBe(true);
    expect(isAssistPageDead("already")).toBe(true);
    expect(isAssistPageDead("login")).toBe(true);
    expect(isAssistPageDead("fillable")).toBe(false);
    expect(isAssistPageDead("captcha")).toBe(false);
  });

  it("explains manual submit during assist", () => {
    const state: AssistPageState = {
      phase: "submitted",
      url: "https://docs.google.com/forms/d/e/x/formResponse",
      fingerprint: "x",
    };
    expect(assistAdvancedMessage(state)).toMatch(/submitted in the browser/i);
  });
});
