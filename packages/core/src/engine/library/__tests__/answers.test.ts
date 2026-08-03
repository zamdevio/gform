import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createBatchDir,
  createRunDir,
  writeBatchManifest,
  writeManifest,
} from "../../artifacts/index.js";
import { hasUniqueFieldCollision } from "../answers.js";

describe("hasUniqueFieldCollision", () => {
  let home: string;
  let prevHome: string | undefined;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "gform-unique-"));
    prevHome = process.env.GFORM_HOME;
    process.env.GFORM_HOME = home;
    mkdirSync(join(home, "artifacts"), { recursive: true });
  });

  afterEach(() => {
    if (prevHome === undefined) delete process.env.GFORM_HOME;
    else process.env.GFORM_HOME = prevHome;
    rmSync(home, { recursive: true, force: true });
  });

  it("detects unique signatures on batch children (history scope)", () => {
    const { batchId, batchDir } = createBatchDir({ form: "persona", home });
    const child = createRunDir({
      form: "persona",
      batchDir,
      runIndex: 1,
      home,
    });
    writeManifest(child.runDir, {
      runId: child.runId,
      batchId,
      form: "persona",
      status: "success",
      startedAt: "2026-08-04T01:00:00.000Z",
      uniqueSignature: "Email=ada@example.com",
      answers: [{ action: "text", question: "Email", value: "ada@example.com" }],
      paths: {
        dir: child.runDir,
        log: join(child.runDir, "run.log"),
        screenshots: join(child.runDir, "screenshots"),
      },
    });
    writeBatchManifest(batchDir, {
      batchId,
      form: "persona",
      status: "finished",
      startedAt: "2026-08-04T01:00:00.000Z",
      finishedAt: "2026-08-04T01:01:00.000Z",
      repeat: 1,
      concurrency: 1,
      children: [{ runId: child.runId, dir: child.runDir, status: "success" }],
    });

    expect(
      hasUniqueFieldCollision({
        form: "persona",
        signature: "Email=ada@example.com",
        scope: "history",
        batchSeen: new Set(),
        home,
      }),
    ).toBe(true);
    expect(
      hasUniqueFieldCollision({
        form: "persona",
        signature: "Email=grace@example.com",
        scope: "history",
        batchSeen: new Set(),
        home,
      }),
    ).toBe(false);
  });

  it("scope=batch only uses batchSeen", () => {
    expect(
      hasUniqueFieldCollision({
        form: "persona",
        signature: "Email=ada@example.com",
        scope: "batch",
        batchSeen: new Set(["Email=ada@example.com"]),
        home,
      }),
    ).toBe(true);
    expect(
      hasUniqueFieldCollision({
        form: "persona",
        signature: "Email=ada@example.com",
        scope: "batch",
        batchSeen: new Set(),
        home,
      }),
    ).toBe(false);
  });
});
