import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createRunDir,
  createBatchDir,
  writeManifest,
  writeBatchManifest,
  listArtifactEntries,
  findArtifact,
  restoreFormFromArtifact,
  rebuildArtifactIndex,
  artifactIndexPath,
  newArtifactId,
  parseArtifactRef,
  isHexArtifactId,
  appendHistory,
  deleteArtifact,
  readHistory,
} from "../index.js";
import { ARTIFACT_CONFIG_FILENAME } from "../../../shared/constants/index.js";

const SAMPLE_YAML = `name: contact
url: https://docs.google.com/forms/d/e/1FAIpQLSf65vWD3mlr8j_re-4bCWc25HsDzSJyyQScw7O3d5z9OPlt0w/viewform
options:
  headed: false
  locale: en-US
  variantMode: rotate
steps:
  - action: text
    question: Name
    value: Abdisamed
  - action: submit
`;

describe("artifact ids + index + restore", () => {
  let home: string;
  let prevHome: string | undefined;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "gform-art-"));
    prevHome = process.env.GFORM_HOME;
    process.env.GFORM_HOME = home;
    mkdirSync(join(home, "forms"), { recursive: true });
    mkdirSync(join(home, "artifacts"), { recursive: true });
  });

  afterEach(() => {
    if (prevHome === undefined) delete process.env.GFORM_HOME;
    else process.env.GFORM_HOME = prevHome;
    rmSync(home, { recursive: true, force: true });
  });

  it("mints 16-hex ids", () => {
    const id = newArtifactId(home);
    expect(isHexArtifactId(id)).toBe(true);
    expect(parseArtifactRef(`${id}/r01`)).toEqual({ id, child: "r01" });
    expect(parseArtifactRef(`${id}:r02`)).toEqual({ id, child: "r02" });
  });

  it("does not create empty screenshots/ until ensureScreenshotsDir", () => {
    const { runDir, screenshotsDir } = createRunDir({
      form: "contact",
      home,
    });
    expect(existsSync(screenshotsDir)).toBe(false);
    expect(screenshotsDir).toBe(join(runDir, "screenshots"));
  });

  it("snapshots config.yaml and indexes by startedAt", () => {
    const src = join(home, "forms", "contact.yaml");
    writeFileSync(src, SAMPLE_YAML, "utf8");

    const { runId, runDir } = createRunDir({
      form: "contact",
      configPath: src,
      home,
    });
    expect(isHexArtifactId(runId)).toBe(true);
    expect(existsSync(join(runDir, ARTIFACT_CONFIG_FILENAME))).toBe(true);

    writeManifest(runDir, {
      runId,
      form: "contact",
      status: "success",
      startedAt: "2026-08-02T01:00:00.000Z",
      finishedAt: "2026-08-02T01:00:10.000Z",
      durationMs: 10_000,
      paths: {
        dir: runDir,
        log: join(runDir, "run.log"),
        screenshots: join(runDir, "screenshots"),
      },
    });

    const older = createRunDir({ form: "contact", home });
    writeManifest(older.runDir, {
      runId: older.runId,
      form: "contact",
      status: "failed",
      startedAt: "2026-08-01T01:00:00.000Z",
      paths: {
        dir: older.runDir,
        log: join(older.runDir, "run.log"),
        screenshots: join(older.runDir, "screenshots"),
      },
    });

    const list = listArtifactEntries(home);
    expect(list.map((e) => e.id)).toEqual([runId, older.runId]);
    expect(list[0]!.hasConfig).toBe(true);
    expect(existsSync(artifactIndexPath(home))).toBe(true);

    const found = findArtifact(runId.slice(0, 8), home);
    expect(found?.id).toBe(runId);
  });

  it("heals index when a dir is added behind its back", () => {
    const { runId, runDir } = createRunDir({ form: "contact", home });
    writeManifest(runDir, {
      runId,
      form: "contact",
      status: "success",
      startedAt: "2026-08-02T02:00:00.000Z",
      paths: {
        dir: runDir,
        log: join(runDir, "run.log"),
        screenshots: join(runDir, "screenshots"),
      },
    });

    // Plant a dir without going through createRunDir index upsert timing
    const extraId = "manual-planted-artifact-dir";
    const extraDir = join(home, "artifacts", extraId);
    mkdirSync(join(extraDir, "screenshots"), { recursive: true });
    writeFileSync(join(extraDir, "run.log"), "", "utf8");
    writeFileSync(
      join(extraDir, "manifest.json"),
      JSON.stringify({
        runId: extraId,
        form: "contact",
        status: "success",
        startedAt: "2026-08-02T03:00:00.000Z",
      }) + "\n",
    );

    const list = listArtifactEntries(home);
    expect(list.map((e) => e.id)).toContain(extraId);
    expect(list[0]!.id).toBe(extraId);
  });

  it("restores yaml with save-as and refuses overwrite without force", () => {
    const src = join(home, "forms", "contact.yaml");
    writeFileSync(src, SAMPLE_YAML, "utf8");
    const { runId, runDir } = createRunDir({
      form: "contact",
      configPath: src,
      home,
    });
    writeManifest(runDir, {
      runId,
      form: "contact",
      status: "success",
      startedAt: "2026-08-02T04:00:00.000Z",
      config: {
        path: ARTIFACT_CONFIG_FILENAME,
        sourcePath: src,
      },
      paths: {
        dir: runDir,
        log: join(runDir, "run.log"),
        screenshots: join(runDir, "screenshots"),
      },
    });

    expect(() => restoreFormFromArtifact({ id: runId, home })).toThrow(/already exists/);

    const asNew = restoreFormFromArtifact({
      id: runId,
      saveAs: "contact-restored",
      home,
    });
    expect(asNew.name).toBe("contact-restored");
    expect(readFileSync(asNew.path, "utf8")).toContain("name: contact-restored");

    const forced = restoreFormFromArtifact({ id: runId, force: true, home });
    expect(forced.existed).toBe(true);
    expect(forced.path).toBe(src);
  });

  it("batch parent holds config; child ref resolves", () => {
    const src = join(home, "forms", "contact.yaml");
    writeFileSync(src, SAMPLE_YAML, "utf8");
    const { batchId, batchDir } = createBatchDir({
      form: "contact",
      configPath: src,
      home,
    });
    writeBatchManifest(batchDir, {
      batchId,
      form: "contact",
      status: "finished",
      startedAt: "2026-08-02T05:00:00.000Z",
      finishedAt: "2026-08-02T05:01:00.000Z",
      repeat: 2,
      concurrency: 1,
      children: [],
    });
    const child = createRunDir({
      form: "contact",
      batchDir,
      runIndex: 1,
      home,
    });
    writeManifest(child.runDir, {
      runId: child.runId,
      batchId,
      form: "contact",
      status: "success",
      startedAt: "2026-08-02T05:00:01.000Z",
      paths: {
        dir: child.runDir,
        log: join(child.runDir, "run.log"),
        screenshots: join(child.runDir, "screenshots"),
      },
    });

    const childEntry = findArtifact(`${batchId}/r01`, home);
    expect(childEntry?.id).toBe(`${batchId}/r01`);
    expect(childEntry?.kind).toBe("run");

    const restored = restoreFormFromArtifact({
      id: `${batchId}/r01`,
      saveAs: "from-child",
      home,
    });
    expect(restored.name).toBe("from-child");
  });

  it("rebuildArtifactIndex rewrites cache", () => {
    const { runId, runDir } = createRunDir({ form: "contact", home });
    writeManifest(runDir, {
      runId,
      form: "contact",
      status: "success",
      startedAt: "2026-08-02T06:00:00.000Z",
      paths: {
        dir: runDir,
        log: join(runDir, "run.log"),
        screenshots: join(runDir, "screenshots"),
      },
    });
    const file = rebuildArtifactIndex(home);
    expect(file.entries[runId]?.form).toBe("contact");
  });

  it("deleteArtifact removes dir, index row, and history", () => {
    const { runId, runDir } = createRunDir({ form: "contact", home });
    writeManifest(runDir, {
      runId,
      form: "contact",
      status: "success",
      fingerprint: "abc",
      startedAt: "2026-08-02T07:00:00.000Z",
      paths: {
        dir: runDir,
        log: join(runDir, "run.log"),
        screenshots: join(runDir, "screenshots"),
      },
    });
    appendHistory(
      {
        ts: "2026-08-02T07:00:01.000Z",
        form: "contact",
        fingerprint: "abc",
        status: "success",
        runId,
        artifactDir: runDir,
      },
      home,
    );
    expect(listArtifactEntries(home).some((e) => e.id === runId)).toBe(true);
    expect(readHistory(home)).toHaveLength(1);

    const result = deleteArtifact(runId, { home });
    expect(result.id).toBe(runId);
    expect(result.historyRemoved).toBe(1);
    expect(existsSync(runDir)).toBe(false);
    expect(listArtifactEntries(home).some((e) => e.id === runId)).toBe(false);
    expect(readHistory(home)).toHaveLength(0);
    expect(() => deleteArtifact(`${runId}/r01`, { home })).toThrow(/batch child/i);
  });

  it("deleteArtifact blocks live running unless force", () => {
    const { runId, runDir } = createRunDir({ form: "contact", home });
    writeManifest(runDir, {
      runId,
      form: "contact",
      status: "running",
      startedAt: new Date().toISOString(),
      paths: {
        dir: runDir,
        log: join(runDir, "run.log"),
        screenshots: join(runDir, "screenshots"),
      },
    });
    expect(() => deleteArtifact(runId, { home })).toThrow(/looks live|stale-running/i);
    const result = deleteArtifact(runId, { home, force: true });
    expect(result.id).toBe(runId);
    expect(existsSync(runDir)).toBe(false);
  });
});
