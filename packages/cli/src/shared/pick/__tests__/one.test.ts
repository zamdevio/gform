import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GformError } from "@zamdevio/gform-core";
import { PickCancelled, pickOne } from "../index.js";

vi.mock("../../prompt.js", () => ({
  select: vi.fn(),
}));

import { select } from "../../prompt.js";

const selectMock = vi.mocked(select);

describe("pickOne", () => {
  const prevIn = process.stdin.isTTY;
  const prevOut = process.stdout.isTTY;
  const prevCi = process.env.CI;
  const prevGa = process.env.GITHUB_ACTIONS;

  beforeEach(() => {
    delete process.env.CI;
    delete process.env.GITHUB_ACTIONS;
  });

  afterEach(() => {
    Object.defineProperty(process.stdin, "isTTY", {
      value: prevIn,
      configurable: true,
    });
    Object.defineProperty(process.stdout, "isTTY", {
      value: prevOut,
      configurable: true,
    });
    if (prevCi === undefined) delete process.env.CI;
    else process.env.CI = prevCi;
    if (prevGa === undefined) delete process.env.GITHUB_ACTIONS;
    else process.env.GITHUB_ACTIONS = prevGa;
    selectMock.mockReset();
  });

  it("throws on empty choices", async () => {
    await expect(
      pickOne({
        message: "x",
        choices: [],
        emptyError: "nothing here",
        nonTty: "error",
        nonTtyError: "pass arg",
      }),
    ).rejects.toBeInstanceOf(GformError);
    await expect(
      pickOne({
        message: "x",
        choices: [],
        emptyError: "nothing here",
        nonTty: "error",
        nonTtyError: "pass arg",
      }),
    ).rejects.toThrow(/nothing here/);
  });

  it("auto-selects the only choice", async () => {
    await expect(
      pickOne({
        message: "x",
        choices: [{ name: "a", value: "only" }],
        emptyError: "empty",
        nonTty: "error",
        nonTtyError: "pass",
      }),
    ).resolves.toBe("only");
    expect(selectMock).not.toHaveBeenCalled();
  });

  it("non-TTY multi with error policy throws", async () => {
    Object.defineProperty(process.stdin, "isTTY", {
      value: false,
      configurable: true,
    });
    Object.defineProperty(process.stdout, "isTTY", {
      value: false,
      configurable: true,
    });
    await expect(
      pickOne({
        message: "x",
        choices: [
          { name: "a", value: "1" },
          { name: "b", value: "2" },
        ],
        emptyError: "empty",
        nonTty: "error",
        nonTtyError: "pass an id",
      }),
    ).rejects.toThrow(/pass an id/);
  });

  it("CI=1 forces non-interactive even on TTY", async () => {
    Object.defineProperty(process.stdin, "isTTY", {
      value: true,
      configurable: true,
    });
    Object.defineProperty(process.stdout, "isTTY", {
      value: true,
      configurable: true,
    });
    process.env.CI = "1";
    await expect(
      pickOne({
        message: "x",
        choices: [
          { name: "a", value: "1" },
          { name: "b", value: "2" },
        ],
        emptyError: "empty",
        nonTty: "error",
        nonTtyError: "pass an id",
      }),
    ).rejects.toThrow(/pass an id/);
    expect(selectMock).not.toHaveBeenCalled();
  });

  it("non-TTY multi with first policy returns first", async () => {
    Object.defineProperty(process.stdin, "isTTY", {
      value: false,
      configurable: true,
    });
    Object.defineProperty(process.stdout, "isTTY", {
      value: false,
      configurable: true,
    });
    await expect(
      pickOne({
        message: "x",
        choices: [
          { name: "a", value: "1" },
          { name: "b", value: "2" },
        ],
        emptyError: "empty",
        nonTty: "first",
      }),
    ).resolves.toBe("1");
  });

  it("TTY multi calls select with capped pageSize + no loop", async () => {
    Object.defineProperty(process.stdin, "isTTY", {
      value: true,
      configurable: true,
    });
    Object.defineProperty(process.stdout, "isTTY", {
      value: true,
      configurable: true,
    });
    selectMock.mockResolvedValue("2");
    await expect(
      pickOne({
        message: "pick",
        choices: Array.from({ length: 20 }, (_, i) => ({
          name: `n${i}`,
          value: String(i),
        })),
        emptyError: "empty",
        nonTty: "error",
        nonTtyError: "pass",
      }),
    ).resolves.toBe("2");
    expect(selectMock).toHaveBeenCalledOnce();
    const arg = selectMock.mock.calls[0]![0] as {
      message: string;
      pageSize: number;
      loop: boolean;
      theme: { indexMode: string };
    };
    expect(arg.message).toMatch(/pick/);
    expect(arg.message).toMatch(/20/);
    expect(arg.pageSize).toBe(10);
    expect(arg.loop).toBe(false);
    expect(arg.theme.indexMode).toBe("number");
  });

  it("TTY cancel throws PickCancelled", async () => {
    Object.defineProperty(process.stdin, "isTTY", {
      value: true,
      configurable: true,
    });
    Object.defineProperty(process.stdout, "isTTY", {
      value: true,
      configurable: true,
    });
    const cancel = Object.assign(new Error("Prompt was canceled"), {
      name: "CancelPromptError",
    });
    selectMock.mockRejectedValue(cancel);
    const err = await pickOne({
      message: "pick",
      choices: [
        { name: "a", value: "1" },
        { name: "b", value: "2" },
      ],
      emptyError: "empty",
      cancelError: "Form selection cancelled.",
      nonTty: "error",
      nonTtyError: "pass",
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PickCancelled);
    expect((err as Error).message).toMatch(/Form selection cancelled/);
  });
});
