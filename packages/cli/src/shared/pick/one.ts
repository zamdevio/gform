import { GformError } from "@zamdevio/gform-core";
import { isPromptCancel } from "../../edit/cancel.js";
import { isInteractiveHost } from "../confirm.js";
import { argvHas } from "../helpers.js";
import { logger } from "../logger/index.js";
import { select } from "../prompt.js";
import { getCliRunOptions } from "../run-options.js";
import { style } from "../style.js";
import { peekActiveWallElapsedMs } from "../timer/active.js";
import { PickCancelled } from "./cancel.js";
import { resolvePickPageSize } from "./pageSize.js";
import { formatPickMessage } from "./style.js";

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
   * Multi-choice, non-interactive:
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
 * Shared pick: empty → error; one → auto; else interactive select or non-interactive policy.
 * Select goes through `shared/prompt` → `duringPrompt` (wall timer pauses while waiting).
 *
 * Interactive only when {@link isInteractiveHost} (TTY + not CI / json / silent).
 * Viewport: default 10, Top (`-T`/`--top`) clamped to 3…15, never taller than the list.
 */
export async function pickOne<T>(opts: PickOneOptions<T>): Promise<T> {
  const { choices } = opts;
  if (!choices.length) {
    throw new GformError(opts.emptyError);
  }
  if (choices.length === 1) {
    return choices[0]!.value;
  }

  if (!isInteractiveHost()) {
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
      message: formatPickMessage(opts.message, choices.length),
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
      throw new PickCancelled(
        opts.cancelError ?? "Selection cancelled.",
        peekActiveWallElapsedMs(),
      );
    }
    throw error;
  }
}
