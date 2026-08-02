import { describe, it, expect } from "vitest";
import { isReservedFormName, RESERVED_FORM_NAMES } from "../forms.js";

describe("reserved form names", () => {
  it("flags run subcommand names and aliases", () => {
    for (const name of RESERVED_FORM_NAMES) {
      expect(isReservedFormName(name)).toBe(true);
      expect(isReservedFormName(`${name}.yaml`)).toBe(true);
      expect(isReservedFormName(name.toUpperCase())).toBe(true);
    }
    expect(isReservedFormName("contact")).toBe(false);
    expect(isReservedFormName("listing")).toBe(false);
  });
});
