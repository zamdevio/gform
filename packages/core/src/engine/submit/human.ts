import { logger } from "../../utils/logger.js";

/** True when we can pause for a human (interactive terminal). */
export function canAssistHuman(override?: boolean): boolean {
  if (override === false) return false;
  if (override === true) {
    return Boolean(process.stdin.isTTY);
  }
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

/**
 * Pause automation until the operator presses Enter.
 * Used for soft walls (captcha, login, file pickers) — never for hard walls.
 */
export async function waitForHuman(message: string): Promise<void> {
  logger.warn(message);
  logger.info("Press Enter when done (Ctrl+C to abort)…");
  await new Promise<void>((resolve) => {
    process.stdin.resume();
    process.stdin.once("data", () => {
      process.stdin.pause();
      resolve();
    });
  });
}
