import { describe, expect, it } from "vitest";
import { formConfigSchema } from "../schema.js";

describe("formConfigSchema coerce", () => {
  it("coerces numeric rating values/pools to strings (legacy init YAML)", () => {
    const parsed = formConfigSchema.parse({
      name: "ratings",
      url: "https://docs.google.com/forms/d/e/x/viewform",
      steps: [
        {
          action: "radio",
          question: "Score",
          value: 1,
          pool: [1, 2, 3, 4, 5],
        },
        { action: "submit" },
      ],
    });
    const step = parsed.steps[0];
    expect(step).toMatchObject({
      action: "radio",
      value: "1",
      pool: ["1", "2", "3", "4", "5"],
    });
  });
});
