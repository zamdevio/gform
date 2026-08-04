import { describe, expect, it } from "vitest";
import type { FormConfig } from "../../../types/config/index.js";
import { ConfigError } from "../../../utils/errors.js";
import {
  assertZipPoolLengths,
  resolveConfigForRun,
} from "../variants.js";

const labels = { next: ["Next"], back: ["Back"], submit: ["Submit"] } as const;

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

describe("assertZipPoolLengths", () => {
  it("no-ops for rotate", () => {
    expect(() =>
      assertZipPoolLengths({
        ...zipForm([
          { action: "text", question: "A", value: "1", pool: ["1"] },
          { action: "text", question: "B", value: "2", pool: ["2", "3"] },
        ]),
        options: {
          headed: false,
          slowMo: 0,
          timeoutMs: 1,
          locale: "en-US",
          variantMode: "rotate",
          labels: { ...labels },
        },
      }),
    ).not.toThrow();
  });

  it("errors when zip pools disagree", () => {
    expect(() =>
      assertZipPoolLengths(
        zipForm([
          { action: "text", question: "Name", value: "a", pool: ["Ada", "Bob"] },
          {
            action: "text",
            question: "Email",
            value: "x",
            pool: ["a@x", "b@x", "c@x"],
          },
        ]),
      ),
    ).toThrow(ConfigError);
  });

  it("errors when zip has no pools", () => {
    expect(() =>
      assertZipPoolLengths(
        zipForm([{ action: "text", question: "Name", value: "a" }]),
      ),
    ).toThrow(/at least one step/);
  });
});

describe("resolveConfigForRun zip", () => {
  it("keeps persona rows aligned", () => {
    const config = zipForm([
      { action: "text", question: "Name", value: "x", pool: ["Ada", "Bob"] },
      { action: "text", question: "Email", value: "y", pool: ["a@x", "b@x"] },
    ]);
    const r1 = resolveConfigForRun(config, 1);
    const r2 = resolveConfigForRun(config, 2);
    expect(r1.steps[0]).toMatchObject({ action: "text", value: "Ada" });
    expect(r1.steps[1]).toMatchObject({ action: "text", value: "a@x" });
    expect(r2.steps[0]).toMatchObject({ action: "text", value: "Bob" });
    expect(r2.steps[1]).toMatchObject({ action: "text", value: "b@x" });
  });
});

describe("resolveConfigForRun file source", () => {
  it("pool picks become source.type=local", () => {
    const config = zipForm([
      {
        action: "file",
        question: "Doc",
        pool: ["./a.pdf", "./b.pdf"],
      },
      { action: "submit" },
    ]);
    // zip needs equal pools — use rotate
    config.options.variantMode = "rotate";
    const r1 = resolveConfigForRun(config, 1);
    expect(r1.steps[0]).toMatchObject({
      action: "file",
      source: { type: "local", path: "./a.pdf" },
      pool: undefined,
    });
  });

  it("templates source.path with {{i}}", () => {
    const config = zipForm([
      {
        action: "file",
        question: "Doc",
        source: { type: "local", path: "./r{{i}}.pdf" },
      },
      { action: "submit" },
    ]);
    config.options.variantMode = "rotate";
    const r = resolveConfigForRun(config, 2);
    expect(r.steps[0]).toMatchObject({
      source: { type: "local", path: "./r2.pdf" },
    });
  });
});
