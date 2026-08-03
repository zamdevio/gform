import { describe, expect, it } from "vitest";
import type { ArtifactEntry } from "@zamdevio/gform-core";
import { formatArtifactChip } from "../artifact.js";
import { formatPickMessage, pickDuration, pickWhen } from "../style.js";
import { stripAnsiVisible } from "../../ansi.js";

function entry(
  partial: Partial<ArtifactEntry> & Pick<ArtifactEntry, "id" | "kind">,
): ArtifactEntry {
  return { path: "/tmp", mtimeMs: 1, ...partial };
}

describe("pick style helpers", () => {
  it("formats short durations", () => {
    expect(pickDuration(320)).toBe("320ms");
    expect(pickDuration(3200)).toBe("3.2s");
    expect(pickDuration(65_000)).toBe("1m05s");
  });

  it("truncates ISO startedAt", () => {
    expect(pickWhen("2026-08-03T12:34:56.000Z")).toBe("2026-08-03 12:34");
  });

  it("appends choice count on the prompt title", () => {
    expect(stripAnsiVisible(formatPickMessage("Select artifact", 12))).toBe(
      "Select artifact · 12",
    );
  });
});

describe("formatArtifactChip", () => {
  it("joins id, kind, form, status, duration, when", () => {
    const raw = formatArtifactChip(
      entry({
        id: "abc123",
        kind: "batch",
        form: "contact",
        status: "finished",
        durationMs: 3200,
        startedAt: "2026-08-03T12:34:56.000Z",
      }),
    );
    const plain = stripAnsiVisible(raw);
    expect(plain).toContain("abc123");
    expect(plain).toContain("[batch]");
    expect(plain).toContain("contact");
    expect(plain).toContain("finished");
    expect(plain).toContain("3.2s");
    expect(plain).toContain("2026-08-03 12:34");
  });
});
