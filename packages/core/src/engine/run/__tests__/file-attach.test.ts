import { describe, expect, it } from "vitest";
import { matchFilenameWithExt, matchTruncatedFilename } from "../file-attach.js";

describe("file-attach sniff helpers", () => {
  it("matches truncated Drive chip names (ascii dots)", () => {
    expect(
      matchTruncatedFilename(
        "Document Group01_Studen... Upload 1 supported file: PDF. Max 10 MB.",
      ),
    ).toBe("Group01_Studen...");
  });

  it("matches unicode ellipsis truncation", () => {
    expect(matchTruncatedFilename("Resume Group01_Studen… more")).toBe(
      "Group01_Studen…",
    );
  });

  it("does not let greedy dots eat the truncation marker", () => {
    // Old bug: `[.\\w]+\\.{3}` failed because `.` in the class consumed `...`
    expect(matchTruncatedFilename("Group01_Studen...")).toBe("Group01_Studen...");
    expect(matchTruncatedFilename("abc...")).toBe("abc...");
  });

  it("matches full names with extensions", () => {
    expect(matchFilenameWithExt("attached Report_v2.pdf ready")).toBe(
      "Report_v2.pdf",
    );
  });
});
