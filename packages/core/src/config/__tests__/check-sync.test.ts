import { describe, expect, it } from "vitest";
import {
  applyCheckSyncPatch,
  diffFormAgainstInspection,
  stubStepFromQuestion,
} from "../check-sync.js";
import type { FormConfig } from "../schema.js";
import type { FormInspection, InspectQuestion } from "../../types/inspect/index.js";

function baseInspection(
  questions: InspectQuestion[],
): FormInspection {
  return {
    url: "https://docs.google.com/forms/d/e/x/viewform",
    formId: "x",
    title: "Doc",
    description: null,
    questionCount: questions.filter((q) => q.answerable !== false).length,
    pageCount: questions.filter((q) => q.type === "section").length || (questions.length ? 1 : 0),
    sectionCount: questions.filter((q) => q.type === "section").length || (questions.length ? 1 : 0),
    questions,
    typeCounts: {},
    flags: {
      hasFileUpload: questions.some((q) => q.type === "file_upload"),
      invisibleCaptchaOnSubmit: null,
      looksClosed: false,
      looksLoginWall: false,
      looksAlreadyResponded: false,
      looksBotCheck: false,
      fillable: true,
      collectEmail: false,
      collectEmailMode: null,
    },
    notes: [],
    unknownTypeCodes: [],
  };
}

function q(
  partial: Partial<InspectQuestion> & Pick<InspectQuestion, "title" | "type">,
): InspectQuestion {
  return {
    id: null,
    typeCode: 0,
    entryId: null,
    required: null,
    options: [],
    answerable: true,
    description: null,
    rows: [],
    branches: {},
    subtype: null,
    accept: [],
    maxFiles: null,
    maxBytes: null,
    fileHint: null,
    ...partial,
  };
}

const sampleConfig: FormConfig = {
  name: "document",
  url: "https://docs.google.com/forms/d/e/x/viewform",
  options: {
    headed: false,
    slowMo: 80,
    timeoutMs: 45000,
    locale: "en-US",
    variantMode: "rotate",
    labels: { next: ["Next"], back: ["Back"], submit: ["Submit"] },
  },
  steps: [
    { action: "text", question: "Name", value: "Alex" },
    {
      action: "file",
      question: "Document",
      accept: ["pdf"],
      source: { type: "local", path: "./a.pdf" },
    },
    { action: "submit" },
  ],
};

describe("diffFormAgainstInspection", () => {
  it("widens accept from live without dropping YAML tokens", () => {
    const inspection = baseInspection([
      q({
        title: "Name",
        type: "short_text",
      }),
      q({
        title: "Document",
        type: "file_upload",
        accept: ["presentation", "image"],
      }),
    ]);
    const diff = diffFormAgainstInspection(sampleConfig, inspection);
    expect(diff.hasWrites).toBe(true);
    const accept = diff.changes.find((c) => c.kind === "accept");
    expect(accept).toMatchObject({
      kind: "accept",
      question: "Document",
      from: ["pdf"],
    });
    expect(accept && accept.kind === "accept" ? accept.to : []).toEqual(
      expect.arrayContaining(["pdf", "presentation", "image"]),
    );
  });

  it("does not narrow YAML accept when live is a subset", () => {
    const wide: FormConfig = {
      ...sampleConfig,
      steps: sampleConfig.steps.map((s) =>
        s.action === "file"
          ? {
              ...s,
              accept: ["document", "pdf", "presentation", "image"],
            }
          : s,
      ),
    };
    const inspection = baseInspection([
      q({ title: "Name", type: "short_text" }),
      q({
        title: "Document",
        type: "file_upload",
        accept: ["document"],
      }),
    ]);
    const diff = diffFormAgainstInspection(wide, inspection);
    expect(diff.changes.some((c) => c.kind === "accept")).toBe(false);
  });

  it("adds stub for new live question; never touches existing answers", () => {
    const inspection = baseInspection([
      q({ title: "Name", type: "short_text" }),
      q({
        title: "Document",
        type: "file_upload",
        accept: ["pdf"],
      }),
      q({
        title: "Notes",
        type: "paragraph",
      }),
    ]);
    const diff = diffFormAgainstInspection(sampleConfig, inspection);
    const add = diff.changes.find((c) => c.kind === "add-step");
    expect(add).toMatchObject({ kind: "add-step", question: "Notes" });
    const patched = applyCheckSyncPatch(sampleConfig, diff);
    const name = patched.steps.find(
      (s) => s.action === "text" && s.question === "Name",
    );
    expect(name).toMatchObject({ value: "Alex" });
    expect(patched.steps.some((s) => s.action === "submit")).toBe(true);
    const notesIdx = patched.steps.findIndex(
      (s) => "question" in s && s.question === "Notes",
    );
    const submitIdx = patched.steps.findIndex((s) => s.action === "submit");
    expect(notesIdx).toBeGreaterThan(-1);
    expect(notesIdx).toBeLessThan(submitIdx);
  });

  it("warns on orphan YAML steps without deleting", () => {
    const inspection = baseInspection([
      q({
        title: "Document",
        type: "file_upload",
        accept: ["pdf"],
      }),
    ]);
    const diff = diffFormAgainstInspection(sampleConfig, inspection);
    expect(
      diff.changes.some(
        (c) => c.kind === "orphan-step" && c.question === "Name",
      ),
    ).toBe(true);
    const patched = applyCheckSyncPatch(sampleConfig, diff);
    expect(
      patched.steps.some((s) => "question" in s && s.question === "Name"),
    ).toBe(true);
  });
});

describe("stubStepFromQuestion", () => {
  it("scaffolds file accept from live", () => {
    const step = stubStepFromQuestion(
      q({
        title: "Upload",
        type: "file_upload",
        accept: ["pdf", "image"],
      }),
    );
    expect(step).toMatchObject({
      action: "file",
      question: "Upload",
      accept: ["pdf", "image"],
    });
  });
});
