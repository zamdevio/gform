import { describe, expect, it } from "vitest";
import {
  resolveRunReason,
  RUN_REASON_META,
  isRunReasonCode,
} from "../../../shared/constants/index.js";
import {
  assessArtifactLiveness,
  formatLivenessBlockMessage,
  homogeneousChildReason,
} from "../guard.js";
import type { ArtifactEntry, BatchManifest } from "../../../types/artifacts/index.js";

describe("resolveRunReason", () => {
  it("uses default message from meta", () => {
    expect(resolveRunReason("ok")).toEqual({
      reason: "ok",
      message: RUN_REASON_META.ok.message,
    });
    expect(resolveRunReason("once").message).toMatch(/--once/);
  });

  it("allows message override", () => {
    expect(resolveRunReason("error", "boom")).toEqual({
      reason: "error",
      message: "boom",
    });
  });

  it("recognizes codes", () => {
    expect(isRunReasonCode("unique-field")).toBe(true);
    expect(isRunReasonCode("nope")).toBe(false);
  });
});

describe("assessArtifactLiveness", () => {
  const base = (over: Partial<ArtifactEntry>): ArtifactEntry => ({
    id: "aabbccddeeff0011",
    kind: "run",
    path: "/tmp/x",
    status: "running",
    mtimeMs: Date.now(),
    manifestMtimeMs: Date.now(),
    ...over,
  });

  it("marks recent running as live", () => {
    const now = 1_000_000;
    const live = assessArtifactLiveness(
      base({ manifestMtimeMs: now - 5_000, mtimeMs: now - 5_000 }),
      { timeoutMs: 60_000, now },
    );
    expect(live.state).toBe("live");
    expect(live.confidence).toBeGreaterThan(0.5);
    expect(formatLivenessBlockMessage(live, "aabb")).toMatch(/looks live/i);
  });

  it("marks quiet running as stale", () => {
    const now = 1_000_000;
    const live = assessArtifactLiveness(
      base({ manifestMtimeMs: now - 600_000, mtimeMs: now - 600_000 }),
      { timeoutMs: 60_000, now },
    );
    expect(live.state).toBe("stale");
    expect(formatLivenessBlockMessage(live, "aabb")).toMatch(/--force/i);
  });

  it("idle when not running", () => {
    const live = assessArtifactLiveness(
      base({ status: "success" }),
      { now: Date.now() },
    );
    expect(live.state).toBe("idle");
    expect(live.confidence).toBe(0);
  });
});

describe("homogeneousChildReason", () => {
  it("returns shared reason when all children match", () => {
    const batch: BatchManifest = {
      batchId: "b1",
      form: "contact",
      startedAt: "t",
      repeat: 2,
      concurrency: 1,
      children: [
        {
          runId: "r01",
          dir: "/a",
          status: "skipped",
          reason: "once",
          message: "Skipped — fingerprint already succeeded (--once)",
        },
        {
          runId: "r02",
          dir: "/b",
          status: "skipped",
          reason: "once",
          message: "Skipped — fingerprint already succeeded (--once)",
        },
      ],
    };
    expect(homogeneousChildReason(batch)).toEqual({
      reason: "once",
      message: "Skipped — fingerprint already succeeded (--once)",
    });
  });

  it("returns empty when reasons diverge", () => {
    const batch: BatchManifest = {
      batchId: "b1",
      form: "contact",
      startedAt: "t",
      repeat: 2,
      concurrency: 1,
      children: [
        { runId: "r01", dir: "/a", status: "success", reason: "ok" },
        { runId: "r02", dir: "/b", status: "skipped", reason: "once" },
      ],
    };
    expect(homogeneousChildReason(batch)).toEqual({});
  });
});
