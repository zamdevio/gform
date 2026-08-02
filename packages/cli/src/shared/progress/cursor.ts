/**
 * stderr multi-line clear/redraw for live progress panels.
 */

/**
 * Jump up `lines` rows, erase each (EL + newline). Cursor ends just below the block.
 */
export function clearStderrLines(lines: number): void {
  if (!process.stderr.isTTY) return;
  const n = Math.trunc(lines);
  if (!Number.isFinite(n) || n <= 0) return;
  process.stderr.write("\r");
  process.stderr.write(`\x1b[${String(n)}A`);
  for (let i = 0; i < n; i += 1) {
    process.stderr.write("\x1b[K\n");
  }
  process.stderr.write("\r");
}

/**
 * Wipe then move cursor back to the first line of the block for in-place redraw.
 */
export function rewindStderrForRedraw(lines: number): void {
  if (!process.stderr.isTTY) return;
  const n = Math.trunc(lines);
  if (!Number.isFinite(n) || n <= 0) return;
  clearStderrLines(n);
  process.stderr.write(`\x1b[${String(n)}A`);
  process.stderr.write("\r");
}
