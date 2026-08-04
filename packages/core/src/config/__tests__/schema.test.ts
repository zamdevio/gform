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

describe("file source", () => {
  const base = {
    name: "docs",
    url: "https://docs.google.com/forms/d/e/x/viewform",
  };

  it("accepts source.type local|gdrive|remote", () => {
    const id = "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms";
    for (const source of [
      { type: "local" as const, path: "./a.pdf" },
      { type: "gdrive" as const, id },
      {
        type: "gdrive" as const,
        link: `https://drive.google.com/file/d/${id}/view`,
      },
      { type: "gdrive" as const, id, link: `https://drive.google.com/file/d/${id}/view` },
      { type: "remote" as const, url: "https://example.com/a.pdf" },
    ]) {
      const parsed = formConfigSchema.parse({
        ...base,
        steps: [
          { action: "file", question: "Doc", source, accept: ["pdf"], maxBytes: 1000 },
          { action: "submit" },
        ],
      });
      expect(parsed.steps[0]).toMatchObject({ action: "file", source });
    }
  });

  it("rejects gdrive without id or link", () => {
    expect(() =>
      formConfigSchema.parse({
        ...base,
        steps: [
          { action: "file", question: "Doc", source: { type: "gdrive" } },
          { action: "submit" },
        ],
      }),
    ).toThrow();
  });

  it("rejects bare path/url (use source:)", () => {
    expect(() =>
      formConfigSchema.parse({
        ...base,
        steps: [
          {
            action: "file",
            question: "Doc",
            path: "./a.pdf",
          },
          { action: "submit" },
        ],
      }),
    ).toThrow();
  });
});
