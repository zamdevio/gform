/**
 * Multi-line clear/redraw — stderr (live panel) and stdout (edit listings).
 */

type TtyStream = NodeJS.WritableStream & { isTTY?: boolean };

function clearStreamLines(stream: TtyStream, lines: number): void {
  if (!stream.isTTY) return;
  const n = Math.trunc(lines);
  if (!Number.isFinite(n) || n <= 0) return;
  stream.write("\r");
  stream.write(`\x1b[${String(n)}A`);
  for (let i = 0; i < n; i += 1) {
    stream.write("\x1b[K\n");
  }
  stream.write("\r");
}

/** Jump up `lines` rows, erase each (EL + newline). Cursor ends just below the block. */
export function clearStderrLines(lines: number): void {
  clearStreamLines(process.stderr, lines);
}

/**
 * Remove `lines` of stdout above the cursor (ANSI DL) so Esc/Back does not leave
 * blank gaps. Cursor must sit just below the block (e.g. after inquirer clear).
 */
export function reclaimStdoutLines(lines: number): void {
  if (!process.stdout.isTTY) return;
  const n = Math.trunc(lines);
  if (!Number.isFinite(n) || n <= 0) return;
  process.stdout.write("\r");
  process.stdout.write(`\x1b[${String(n)}A`); // first line of block
  process.stdout.write(`\x1b[${String(n)}M`); // delete n lines (scroll up)
  process.stdout.write("\r");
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
