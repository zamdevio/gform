import { describe, it, expect } from "vitest";
import { preferAskChoice } from "../prefer-ask.js";

describe("preferAskChoice", () => {
  it("returns null when preferAsk is off", async () => {
    const picked = await preferAskChoice(
      {
        preferAsk: false,
        onPreferAsk: async () => "assist",
      },
      {
        id: "file-assist-fallback",
        question: "q",
        choices: [{ name: "Assist", value: "assist" }],
      },
    );
    expect(picked).toBeNull();
  });

  it("returns host choice when preferAsk is on", async () => {
    const picked = await preferAskChoice(
      {
        preferAsk: true,
        onPreferAsk: async (req) => {
          expect(req.id).toBe("file-assist-fallback");
          return "skip";
        },
      },
      {
        id: "file-assist-fallback",
        question: "q",
        choices: [
          { name: "Skip", value: "skip" },
          { name: "Abort", value: "abort" },
        ],
      },
    );
    expect(picked).toBe("skip");
  });

  it("maps null host result to null", async () => {
    const picked = await preferAskChoice(
      {
        preferAsk: true,
        onPreferAsk: async () => null,
      },
      {
        id: "soft-wall-enable-assist",
        question: "q",
        choices: [{ name: "Abort", value: "abort" }],
      },
    );
    expect(picked).toBeNull();
  });
});
