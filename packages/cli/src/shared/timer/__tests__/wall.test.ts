import { afterEach, describe, expect, it, vi } from "vitest";
import { attachWallTimer, createWallTimer, duringPrompt } from "../index.js";

afterEach(() => {
  vi.useRealTimers();
});

describe("createWallTimer", () => {
  it("excludes paused intervals from elapsedMs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000);
    const t = createWallTimer();
    vi.setSystemTime(1_100);
    expect(t.elapsedMs()).toBe(100);

    t.pause();
    vi.setSystemTime(1_500);
    expect(t.elapsedMs()).toBe(100);

    t.resume();
    vi.setSystemTime(1_550);
    expect(t.elapsedMs()).toBe(150);
  });

  it("nests pauses", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const t = createWallTimer();
    t.pause();
    t.pause();
    vi.setSystemTime(200);
    t.resume();
    vi.setSystemTime(300);
    expect(t.elapsedMs()).toBe(0);
    t.resume();
    vi.setSystemTime(350);
    expect(t.elapsedMs()).toBe(50);
  });
});

describe("duringPrompt", () => {
  it("pauses the active wall timer while the prompt runs", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const t = attachWallTimer();
    try {
      vi.setSystemTime(50);
      await duringPrompt(async () => {
        vi.setSystemTime(250);
      });
      vi.setSystemTime(280);
      expect(t.elapsedMs()).toBe(80);
    } finally {
      t.dispose();
    }
  });
});
