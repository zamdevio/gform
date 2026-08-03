import { describe, expect, it } from "vitest";
import type { FormConfig } from "@zamdevio/gform-core";
import { listZipPersonaRows } from "../personas.js";

const labels = { next: ["Next"], back: ["Back"], submit: ["Submit"] };

function zipForm(steps: FormConfig["steps"]): FormConfig {
  return {
    name: "demo",
    url: "https://docs.google.com/forms/d/e/x/viewform",
    options: {
      headed: false,
      slowMo: 0,
      timeoutMs: 1000,
      locale: "en-US",
      variantMode: "zip",
      labels: { ...labels },
    },
    steps,
  };
}

describe("listZipPersonaRows", () => {
  it("aligns pooled fields into persona rows", () => {
    const rows = listZipPersonaRows(
      zipForm([
        { action: "text", question: "Name", value: "x", pool: ["Ada", "Bob"] },
        { action: "text", question: "Email", value: "y", pool: ["a@x", "b@x"] },
        { action: "submit" },
      ]),
    );
    expect(rows).toEqual([
      { index: 1, cells: ["Name=Ada", "Email=a@x"] },
      { index: 2, cells: ["Name=Bob", "Email=b@x"] },
    ]);
  });
});
