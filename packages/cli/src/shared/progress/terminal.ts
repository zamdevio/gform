/** ANSI cursor visibility (VT220) — stderr during live progress. */

export function hideCursor(): string {
  return "\u001B[?25l";
}

export function showCursor(): string {
  return "\u001B[?25h";
}

/** Force show on stdout (SIGINT / hard exit). */
export function forceShowCursor(): void {
  try {
    process.stdout.write(showCursor());
  } catch {
    /* ignore */
  }
}

/**
 * BEL (`\x07`) — soft terminal “nudge” when the operator hits a wall
 * (e.g. Esc at the top-level edit menu with nowhere to go).
 * Skipped when stdout is not a TTY.
 */
export function notifyBell(): void {
  if (!process.stdout.isTTY) return;
  try {
    process.stdout.write("\x07");
  } catch {
    /* ignore */
  }
}
