import { describe, expect, it } from "vitest";
import {
  PICK_PAGE_DEFAULT,
  PICK_PAGE_MAX,
  PICK_PAGE_MIN,
} from "../../constants/index.js";
import { resolvePickPageSize } from "../pageSize.js";

describe("resolvePickPageSize", () => {
  it("defaults to 10 capped by choice count", () => {
    expect(resolvePickPageSize({ choiceCount: 50 })).toEqual({
      pageSize: PICK_PAGE_DEFAULT,
    });
    expect(resolvePickPageSize({ choiceCount: 4 })).toEqual({ pageSize: 4 });
  });

  it("honors Top within 3..15", () => {
    expect(
      resolvePickPageSize({ choiceCount: 50, requestedTop: 7 }),
    ).toEqual({ pageSize: 7 });
  });

  it("caps above max with warn", () => {
    expect(
      resolvePickPageSize({ choiceCount: 50, requestedTop: 40 }),
    ).toEqual({
      pageSize: PICK_PAGE_MAX,
      warn: `Picker shows at most ${PICK_PAGE_MAX} rows (got Top 40).`,
    });
  });

  it("raises below min with warn", () => {
    expect(
      resolvePickPageSize({ choiceCount: 50, requestedTop: 1 }),
    ).toEqual({
      pageSize: PICK_PAGE_MIN,
      warn: `Picker shows at least ${PICK_PAGE_MIN} rows (got Top 1).`,
    });
  });
});
