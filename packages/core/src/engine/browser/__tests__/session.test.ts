import { describe, expect, it } from "vitest";
import { urlLooksSignedInArea, urlLooksSignedOut } from "../session.js";

describe("google session url heuristics", () => {
  it("rejects marketing about page", () => {
    expect(urlLooksSignedOut("https://www.google.com/account/about/?hl=en")).toBe(
      true,
    );
  });

  it("rejects login urls", () => {
    expect(
      urlLooksSignedOut(
        "https://accounts.google.com/InteractiveLogin?continue=https://myaccount.google.com",
      ),
    ).toBe(true);
  });

  it("accepts myaccount area", () => {
    expect(urlLooksSignedInArea("https://myaccount.google.com/?hl=en")).toBe(true);
    expect(urlLooksSignedInArea("https://myaccount.google.com/personal-info")).toBe(
      true,
    );
  });

  it("does not treat about as signed-in area", () => {
    expect(urlLooksSignedInArea("https://www.google.com/account/about/?hl=en")).toBe(
      false,
    );
  });
});
