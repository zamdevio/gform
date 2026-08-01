import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  activateAuthProfile,
  clearAllAuthProfiles,
  getActiveAuthProfileName,
  listAuthProfiles,
  resolveAuthProfileForUse,
  resolveAuthStoragePath,
} from "../profiles.js";

let home: string;
let prevHome: string | undefined;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "gform-auth-"));
  prevHome = process.env.GFORM_HOME;
  process.env.GFORM_HOME = home;
  mkdirSync(join(home, "auth", "profiles"), { recursive: true });
});

afterEach(() => {
  if (prevHome === undefined) delete process.env.GFORM_HOME;
  else process.env.GFORM_HOME = prevHome;
  rmSync(home, { recursive: true, force: true });
});

function seedProfile(name: string): void {
  const dir = join(home, "auth", "profiles", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "storage.json"), '{"cookies":[]}');
  writeFileSync(
    join(dir, "meta.json"),
    JSON.stringify({
      name,
      createdAt: "t",
      updatedAt: "t",
      lastVerifiedAt: null,
    }),
  );
}

describe("auth profiles store", () => {
  it("activate / resolve / clear", () => {
    seedProfile("work");
    activateAuthProfile("work", home);
    expect(getActiveAuthProfileName(home)).toBe("work");
    expect(resolveAuthStoragePath(undefined, home).profile).toBe("work");
    expect(clearAllAuthProfiles(home)).toBe(1);
    expect(listAuthProfiles(home)).toEqual([]);
    expect(getActiveAuthProfileName(home)).toBeNull();
  });

  it("resolveAuthProfileForUse: active, then whenUnresolved", async () => {
    seedProfile("a");
    seedProfile("b");
    activateAuthProfile("b", home);
    const active = await resolveAuthProfileForUse({ home });
    expect(active.profile).toBe("b");

    // clear active
    clearAllAuthProfiles(home);
    seedProfile("a");
    seedProfile("b");
    const picked = await resolveAuthProfileForUse({
      home,
      whenUnresolved: (profiles) => profiles[0]!.name,
    });
    expect(picked.profile).toBe("a");
  });
});
