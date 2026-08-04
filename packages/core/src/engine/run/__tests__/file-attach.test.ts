import { describe, expect, it } from "vitest";
import {
  parseFormsFileChip,
  selectedFilesListHasItem,
} from "../file-attach.js";
import { driveCacheSource, driveDownloadUrl } from "../../../content/drive/index.js";

const EMPTY = `
<div><div id="i30" class="Y01Dsf" jsname="EpCqVb">Upload 1 supported file: PDF. Max 10 MB.</div>
<div jsname="kTlJSc" class="eggRIc" role="list" aria-label="Selected files"></div>
<div role="button" aria-label="Add File"><span>Add File</span></div></div>
`;

const ATTACHED = `
<div jsmodel="CP1oW"><div role="heading" aria-level="3"><span>Document</span></div>
<div id="i30">Upload 1 supported file: PDF. Max 10 MB.</div>
<div jsname="kTlJSc" class="eggRIc" role="list" aria-label="Selected files">
  <div data-tooltip="Group01_StudentManagement.pdf" role="listitem" class="yP1fJf">
    <div jsname="XPtOyb" data-id="1A7OOYM9E5_QpQgtEzTKsxG_G2lfEdYNM"
      data-mime-type="application/pdf"
      data-view-file-link="https://drive.google.com/u/0/open?id=1A7OOYM9E5_QpQgtEzTKsxG_G2lfEdYNM&amp;usp=forms_web">
      <div aria-label="Open file"><div class="ZXoVYe ybj8pf">Group01_StudentManagement.pdf</div></div>
      <div role="button" aria-label="Remove file" data-tooltip="Remove file"></div>
    </div>
  </div>
</div>
<div role="button" aria-label="Add File" style="display: none;">Add File</div></div>
`;

describe("Forms Selected-files contract", () => {
  it("treats empty Selected files list as not attached", () => {
    expect(selectedFilesListHasItem(EMPTY)).toBe(false);
    expect(parseFormsFileChip(EMPTY)).toEqual({ attached: false });
  });

  it("reads Drive chip metadata when listitem is present", () => {
    expect(selectedFilesListHasItem(ATTACHED)).toBe(true);
    const chip = parseFormsFileChip(ATTACHED);
    expect(chip.attached).toBe(true);
    expect(chip.driveId).toBe("1A7OOYM9E5_QpQgtEzTKsxG_G2lfEdYNM");
    expect(chip.mime).toBe("application/pdf");
    expect(chip.filename).toBe("Group01_StudentManagement.pdf");
    expect(chip.via).toBe("selected-list");
  });

  it("does not treat Remove-only chrome without Selected listitem as attached", () => {
    const junk = `<div aria-label="Remove something">x</div><div role="list" aria-label="Selected files"></div>`;
    expect(parseFormsFileChip(junk).attached).toBe(false);
  });
});

describe("drive fetch helpers", () => {
  it("builds cache source and download URL", () => {
    expect(driveCacheSource(" abc ")).toBe("drive:abc");
    expect(driveDownloadUrl("abc")).toContain("id=abc");
    expect(driveDownloadUrl("abc")).toContain("confirm=t");
    expect(driveDownloadUrl("abc", "tok")).toContain("confirm=tok");
  });
});
