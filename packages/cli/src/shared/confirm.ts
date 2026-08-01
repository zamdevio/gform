import { confirm } from "@inquirer/prompts";
import { logger } from "./logger/index.js";
import { isPromptCancel } from "../edit/cancel.js";

/**
 * Destructive confirm: TTY → y/N (default **no**); non-TTY → require `--yes`.
 * Returns false on cancel / declined / missing --yes.
 */
export async function confirmDestructive(opts: {
  message: string;
  yes: boolean;
}): Promise<boolean> {
  if (opts.yes) return true;

  const tty = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  if (!tty) {
    logger.warn("Non-TTY: pass --yes to confirm.");
    return false;
  }

  try {
    return await confirm({ message: opts.message, default: false });
  } catch (error) {
    if (isPromptCancel(error)) return false;
    throw error;
  }
}
