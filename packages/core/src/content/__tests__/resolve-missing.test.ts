import { describe, expect, it } from "vitest";
import { formatMissingFileMessage } from "../index.js";

describe("formatMissingFileMessage", () => {
  it("suggests fixing /ahome typos", () => {
    const msg = formatMissingFileMessage(
      "/ahome/amf/.local/share/gform/x.pptx",
      "/tmp",
    );
    expect(msg).toContain("file not found:");
    expect(msg).toContain("Did you mean /home/amf/.local/share/gform/x.pptx?");
    expect(msg).toMatch(/Tip:/);
    expect(msg).toContain("files:");
  });
});
