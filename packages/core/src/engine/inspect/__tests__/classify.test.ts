import { describe, expect, it } from "vitest";
import { classifyFormFetch } from "../classify.js";
import type { FormInspection, FormModel } from "../../../types/inspect/index.js";
import type { FetchedFormHtml } from "../fetch.js";

function emptyFlags(): FormModel["flags"] {
  return {
    hasFileUpload: false,
    invisibleCaptchaOnSubmit: null,
    looksClosed: false,
    looksLoginWall: false,
    looksAlreadyResponded: false,
    looksBotCheck: false,
    fillable: false,
    collectEmail: false,
    collectEmailMode: null,
  };
}

function bareModel(over: Partial<FormModel> = {}): FormModel {
  return {
    url: "https://docs.google.com/forms/d/e/x/viewform",
    formId: null,
    title: null,
    description: null,
    items: [],
    flags: emptyFlags(),
    notes: [],
    unknownTypeCodes: [],
    ...over,
  };
}

function bareInspection(over: Partial<FormInspection> = {}): FormInspection {
  return {
    url: "https://docs.google.com/forms/d/e/x/viewform",
    formId: null,
    title: null,
    description: null,
    questionCount: 0,
    pageCount: 0,
    sectionCount: 0,
    questions: [],
    typeCounts: {},
    flags: emptyFlags(),
    notes: [],
    unknownTypeCodes: [],
    ...over,
  };
}

describe("classifyFormFetch", () => {
  it("marks HTTP 404 as unavailable", () => {
    const fetched: FetchedFormHtml = {
      html: "not found",
      requestUrl: "https://docs.google.com/forms/d/e/x/viewform",
      finalUrl: "https://docs.google.com/forms/d/e/x/viewform",
      httpStatus: 404,
      usedAuth: false,
    };
    const gate = classifyFormFetch({
      fetched,
      model: bareModel(),
      inspection: bareInspection(),
    });
    expect(gate.gate).toBe("unavailable");
  });

  it("marks accounts.google.com redirect as login_required", () => {
    const fetched: FetchedFormHtml = {
      html: "<html>Sign in</html>",
      requestUrl: "https://docs.google.com/forms/d/e/x/viewform",
      finalUrl: "https://accounts.google.com/ServiceLogin",
      httpStatus: 200,
      usedAuth: false,
    };
    const gate = classifyFormFetch({
      fetched,
      model: bareModel(),
      inspection: bareInspection(),
    });
    expect(gate.gate).toBe("login_required");
    expect(gate.reasons.some((r) => /sign-in|--auth/i.test(r))).toBe(true);
  });

  it("marks file-upload account notice without FB as login_required", () => {
    const fetched: FetchedFormHtml = {
      html: "The name, email address and photo associated with your Google Account will be recorded when you upload files",
      requestUrl: "https://docs.google.com/forms/d/e/x/viewform",
      finalUrl: "https://docs.google.com/forms/d/e/x/viewform",
      httpStatus: 200,
      usedAuth: false,
    };
    const gate = classifyFormFetch({
      fetched,
      model: bareModel(),
      inspection: bareInspection(),
    });
    expect(gate.gate).toBe("login_required");
    expect(gate.reasons.some((r) => /file-upload/i.test(r))).toBe(true);
  });
});
