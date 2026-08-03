import { GformError } from "@zamdevio/gform-core";
import { isPromptCancel } from "../../edit/cancel.js";
import { argvHas } from "../helpers.js";
import { logger } from "../logger/index.js";
import { select } from "../prompt.js";
import { getCliRunOptions } from "../run-options.js";
import { style } from "../style.js";
import { resolvePickPageSize } from "./pageSize.js";

type PickChoice<T> = {
  name: string;
  value: T;
  short?: string;
  description?: string;
};

type PickOneOptions<T> = {
  message: string;
  choices: Array<PickChoice<T>>;
  /** Thrown when `choices` is empty. */
  emptyError: string;
  /** Thrown when the user cancels the TTY select (Esc). */
  cancelError?: string;
  /**
   * Multi-choice, non-TTY:
   * - `"error"` — throw `nonTtyError` (forms / artifacts)
   * - `"first"` — first choice (auth default)
   * - function — custom resolve (browsers preferred/ready)
   */
  nonTty: "error" | "first" | ((choices: Array<PickChoice<T>>) => T);
  /** Required when `nonTty: "error"`. */
  nonTtyError?: string;
  /** Highlight this value initially (when present in choices). */
  default?: T;
};

function isTty(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

function pickKeysHelpTip(keys: [key: string, action: string][]): string {
  const withJump: [string, string][] = [
    keys[0] ?? ["↑↓", "navigate"],
    ["1-9", "jump"],
    keys[1] ?? ["⏎", "select"],
  ];
  return withJump
    .map(([key, action]) => `${style.bold(key)} ${style.dim(action)}`)
    .join(style.dim(" • "));
}

function explicitTopRequest(): number | undefined {
  if (!argvHas("--top") && !argvHas("-T")) return undefined;
  return getCliRunOptions().top;
}

/**
 * Shared TTY/non-TTY pick: empty → error; one → auto; else select or nonTty policy.
 * Select goes through `shared/prompt` → `duringPrompt` (wall timer pauses while waiting).
 *
 * Viewport: default 10, `-T` clamped to 3…15, never taller than the choice list.
 * Long lists use inquirer’s paginated window (`loop: false`) — pointer stays in the
 * window while rows scroll (library default for lists taller than `pageSize`).
 */
export async function pickOne<T>(opts: PickOneOptions<T>): Promise<T> {
  const { choices } = opts;
  if (!choices.length) {
    throw new GformError(opts.emptyError);
  }
  if (choices.length === 1) {
    return choices[0]!.value;
  }

  if (!isTty()) {
    if (opts.nonTty === "error") {
      throw new GformError(
        opts.nonTtyError ??
          "Pass an explicit argument (non-interactive; no TTY picker).",
      );
    }
    if (opts.nonTty === "first") {
      return choices[0]!.value;
    }
    return opts.nonTty(choices);
  }

  const { pageSize, warn } = resolvePickPageSize({
    choiceCount: choices.length,
    requestedTop: explicitTopRequest(),
  });
  if (warn) logger.warn(warn);

  try {
    return await select({
      message: opts.message,
      choices,
      pageSize,
      loop: false,
      ...(opts.default !== undefined ? { default: opts.default } : {}),
      theme: {
        indexMode: "number",
        style: {
          keysHelpTip: pickKeysHelpTip,
        },
      },
    });
  } catch (error) {
    if (isPromptCancel(error)) {
      throw new GformError(opts.cancelError ?? "Selection cancelled.");
    }
    throw error;
  }
}
