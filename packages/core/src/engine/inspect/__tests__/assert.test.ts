import { describe, expect, it } from "vitest";
import { assertInspectAllowsRun } from "../inspect.js";
import type { FormInspection } from "../../../types/inspect/index.js";
import { GformError } from "../../../utils/errors.js";

function baseInspection(
  flags: Partial<FormInspection["flags"]>,
): FormInspection {
  return {
    url: "https://example.test",
    formId: null,
    title: "t",
    description: null,
    questionCount: 0,
    pageCount: 0,
    sectionCount: 0,
    questions: [],
    typeCounts: {},
    flags: {
      hasFileUpload: false,
      invisibleCaptchaOnSubmit: false,
      looksClosed: false,
      looksLoginWall: false,
      looksAlreadyResponded: false,
      looksBotCheck: false,
      fillable: true,
      collectEmail: false,
      collectEmailMode: 1,
      ...flags,
    },
    notes: [],
    unknownTypeCodes: [],
  };
}

describe("assertInspectAllowsRun collect-email (F2 / policy C)", () => {
  it("warns without auth when collectEmail (non-strict)", () => {
    expect(() =>
      assertInspectAllowsRun(baseInspection({ collectEmail: true }), {
        auth: false,
        strict: false,
      }),
    ).not.toThrow();
  });

  it("hard-fails under --strict without auth", () => {
    expect(() =>
      assertInspectAllowsRun(baseInspection({ collectEmail: true }), {
        auth: false,
        strict: true,
      }),
    ).toThrow(GformError);
  });

  it("allows collectEmail when auth is set", () => {
    expect(() =>
      assertInspectAllowsRun(baseInspection({ collectEmail: true }), {
        auth: true,
        strict: true,
      }),
    ).not.toThrow();
  });
});
