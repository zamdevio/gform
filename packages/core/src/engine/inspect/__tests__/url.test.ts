import { describe, expect, it } from "vitest";
import { ConfigError } from "../../../utils/errors.js";
import { assertGoogleFormsUrl } from "../url.js";

describe("assertGoogleFormsUrl", () => {
  it("accepts viewform URLs", () => {
    const v = assertGoogleFormsUrl(
      "https://docs.google.com/forms/d/e/1FAIpQLSeQ4_QHHlHkJFALymHbBFt1vVm5_oe65NGOT9SY97RMOqjpig/viewform",
    );
    expect(v.href).toContain("hl=en");
    expect(v.host).toBe("docs.google.com");
  });

  it("accepts forms.gle", () => {
    expect(() => assertGoogleFormsUrl("https://forms.gle/abc123")).not.toThrow();
  });

  it("rejects non-forms hosts before fetch", () => {
    expect(() => assertGoogleFormsUrl("https://example.com/form")).toThrow(
      ConfigError,
    );
  });

  it("rejects editor /edit URLs", () => {
    expect(() =>
      assertGoogleFormsUrl(
        "https://docs.google.com/forms/d/e/xxx/edit",
      ),
    ).toThrow(/editor/i);
  });

  it("rejects garbage", () => {
    expect(() => assertGoogleFormsUrl("not a url")).toThrow(ConfigError);
  });
});
