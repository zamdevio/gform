/**
 * Sole CLI entry for `@inquirer/prompts` — always pauses the wall timer and
 * clears prompt chrome when done (honest timers + edit reclaim).
 * Escape → soft cancel (`CancelPromptError`) for “back” in edit `--ask`.
 */
import readline from "node:readline";
import {
  checkbox as inquirerCheckbox,
  confirm as inquirerConfirm,
  input as inquirerInput,
  number as inquirerNumber,
  select as inquirerSelect,
} from "@inquirer/prompts";
import { duringPrompt } from "./timer/index.js";

const PROMPT_CTX = { clearPromptOnDone: true } as const;

/** Optional session abort (edit `--ask` Ctrl+Z) — applied to every prompt. */
let sessionAbort: AbortSignal | undefined;

export function setPromptAbortSignal(signal: AbortSignal | undefined): void {
  sessionAbort = signal;
}

type PromptFn<Config, Value> = (
  config: Config,
  context?: { clearPromptOnDone?: boolean; signal?: AbortSignal },
) => Promise<Value>;

type CancelablePrompt<Value> = Promise<Value> & { cancel?: () => void };

/** Esc → call inquirer `.cancel()` (CancelPromptError). No-op on non-TTY. */
function attachEscapeCancel(cancel: () => void): () => void {
  if (!process.stdin.isTTY) return () => undefined;
  readline.emitKeypressEvents(process.stdin);
  const onKeypress = (
    _input: string | undefined,
    key: { name?: string } | undefined,
  ): void => {
    if (key?.name === "escape") cancel();
  };
  process.stdin.on("keypress", onKeypress);
  return () => {
    process.stdin.off("keypress", onKeypress);
  };
}

function wrapPrompt<Config, Value>(
  prompt: PromptFn<Config, Value>,
): (config: Config) => Promise<Value> {
  return (config) =>
    duringPrompt(async () => {
      const pending = prompt(config, {
        ...PROMPT_CTX,
        ...(sessionAbort ? { signal: sessionAbort } : {}),
      }) as CancelablePrompt<Value>;

      let settled = false;
      const detachEsc = attachEscapeCancel(() => {
        if (!settled) pending.cancel?.();
      });
      try {
        return await pending;
      } finally {
        settled = true;
        detachEsc();
      }
    });
}

export const input: typeof inquirerInput = wrapPrompt(
  inquirerInput as PromptFn<
    Parameters<typeof inquirerInput>[0],
    Awaited<ReturnType<typeof inquirerInput>>
  >,
) as typeof inquirerInput;

export const select: typeof inquirerSelect = wrapPrompt(
  inquirerSelect as PromptFn<
    Parameters<typeof inquirerSelect>[0],
    Awaited<ReturnType<typeof inquirerSelect>>
  >,
) as typeof inquirerSelect;

export const confirm: typeof inquirerConfirm = wrapPrompt(
  inquirerConfirm as PromptFn<
    Parameters<typeof inquirerConfirm>[0],
    Awaited<ReturnType<typeof inquirerConfirm>>
  >,
) as typeof inquirerConfirm;

export const checkbox: typeof inquirerCheckbox = wrapPrompt(
  inquirerCheckbox as PromptFn<
    Parameters<typeof inquirerCheckbox>[0],
    Awaited<ReturnType<typeof inquirerCheckbox>>
  >,
) as typeof inquirerCheckbox;

export const number: typeof inquirerNumber = wrapPrompt(
  inquirerNumber as PromptFn<
    Parameters<typeof inquirerNumber>[0],
    Awaited<ReturnType<typeof inquirerNumber>>
  >,
) as typeof inquirerNumber;
