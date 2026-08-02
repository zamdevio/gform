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
