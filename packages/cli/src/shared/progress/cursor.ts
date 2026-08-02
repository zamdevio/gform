/**
 * stderr cursor helpers for multi-line live progress redraw.
 * (i18nprune-style EL / CUU — CLI-only.)
 */

/**
 * Move to the start of the current line, jump **up** `lines` rows, erase each row
 * (EL + newline), then CR. Cursor ends just below the former block.
 */
export function clearStderrLines(lines: number): void {
  if (!process.stderr.isTTY) return;
  const n = Math.trunc(lines);
  if (!Number.isFinite(n) || n <= 0) return;
  process.stderr.write("\r");
  process.stderr.write(`\x1b[${String(n)}A`);
  for (let i = 0; i < n; i += 1) {
    process.stderr.write("\x1b[2K\n");
  }
  process.stderr.write("\r");
}

/**
 * Wipe `lines` rows, then move the cursor back to the first line of that block
 * so the caller can redraw in place.
 */
export function rewindStderrForRedraw(lines: number): void {
  if (!process.stderr.isTTY) return;
  const n = Math.trunc(lines);
  if (!Number.isFinite(n) || n <= 0) return;
  clearStderrLines(n);
  process.stderr.write(`\x1b[${String(n)}A`);
  process.stderr.write("\r");
}
