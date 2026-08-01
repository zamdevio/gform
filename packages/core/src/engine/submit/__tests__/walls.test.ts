import { describe, expect, it } from "vitest";
import { wallKindForSubmit } from "../walls.js";

describe("wallKindForSubmit", () => {
  it("treats captcha/login/validation as soft", () => {
    expect(wallKindForSubmit("captcha")).toBe("soft");
    expect(wallKindForSubmit("login")).toBe("soft");
    expect(wallKindForSubmit("validation")).toBe("soft");
  });

  it("treats closed/already/timeout/error as hard", () => {
    expect(wallKindForSubmit("closed")).toBe("hard");
    expect(wallKindForSubmit("already")).toBe("hard");
    expect(wallKindForSubmit("timeout")).toBe("hard");
    expect(wallKindForSubmit("error")).toBe("hard");
  });

  it("treats ok as none", () => {
    expect(wallKindForSubmit("ok")).toBe("none");
  });
});
