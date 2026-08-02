import { CLI_MARK } from "./constants/index.js";
import { style } from "./style.js";

/** Strip SGR + OSC-8 so visible width / fixtures ignore hyperlink chrome. */
export function stripAnsiVisible(s: string): string {
  return s
    .replace(/\u001b\]8;[^\u0007]*\u0007/g, "")
    .replace(/\u001b\]8;[^\u001b]*\u001b\\/g, "")
    .replace(/\u001b\[[0-9;]*m/g, "");
}

/** Columns for one code point (emoji/CJK = 2; em dash & Latin = 1). */
function charWidth(cp: number): number {
  if (cp >= 0xfe00 && cp <= 0xfe0f) return 0; // variation selectors
  // ★ BLACK STAR — Windows Terminal often paints this as 1 column; counting 2 breaks boxes.
  if (cp === 0x2605 || cp === 0x2606) return 1;
  if (cp >= 0x1f000 && cp <= 0x1faff) return 2; // emoji blocks
  if (cp >= 0x2600 && cp <= 0x27bf) return 2; // misc symbols (⚡)
  if (cp >= 0x2300 && cp <= 0x23ff) return 2;
  if (cp >= 0x2e80 && cp <= 0xa4cf) return 2; // CJK radicals…Yi
  if (cp >= 0xac00 && cp <= 0xd7a3) return 2; // Hangul
  if (cp >= 0xf900 && cp <= 0xfaff) return 2;
  if (cp >= 0xfe10 && cp <= 0xfe19) return 2;
  if (cp >= 0xfe30 && cp <= 0xfe6f) return 2;
  if (cp >= 0xff00 && cp <= 0xff60) return 2;
  if (cp >= 0xffe0 && cp <= 0xffe6) return 2;
  if (cp >= 0x20000 && cp <= 0x2fffd) return 2;
  return 1;
}

/** Terminal columns for a string (ANSI stripped). */
export function visibleWidth(s: string): number {
  let width = 0;
  for (const ch of stripAnsiVisible(s)) {
    width += charWidth(ch.codePointAt(0) ?? 0);
  }
  return width;
}

/**
 * Fit one painted line to the terminal width (avoid wrap → empty-gap redraw bugs).
 * Keeps ANSI where possible; truncates by visible columns.
 */
export function truncateToDisplayWidth(s: string, maxCols: number): string {
  if (maxCols <= 0) return "";
  if (visibleWidth(s) <= maxCols) return s;
  const ellipsis = "…";
  const budget = Math.max(1, maxCols - visibleWidth(ellipsis));
  let out = "";
  let width = 0;
  // Walk code points; drop ANSI sequences intact when possible
  let i = 0;
  while (i < s.length) {
    if (s[i] === "\u001b") {
      // OSC-8 hyperlink or SGR — copy through terminator
      if (s.startsWith("\u001b]8;", i)) {
        const bel = s.indexOf("\u0007", i);
        const st = s.indexOf("\u001b\\", i);
        let end = -1;
        if (bel !== -1 && (st === -1 || bel < st)) end = bel + 1;
        else if (st !== -1) end = st + 2;
        if (end === -1) break;
        out += s.slice(i, end);
        i = end;
        continue;
      }
      if (s[i + 1] === "[") {
        let j = i + 2;
        while (j < s.length && !/[a-zA-Z]/.test(s[j]!)) j += 1;
        if (j < s.length) j += 1;
        out += s.slice(i, j);
        i = j;
        continue;
      }
    }
    const cp = s.codePointAt(i)!;
    const ch = String.fromCodePoint(cp);
    const w = charWidth(cp);
    if (width + w > budget) break;
    out += ch;
    width += w;
    i += cp > 0xffff ? 2 : 1;
  }
  return `${out}${ellipsis}`;
}

export function header(
  title: string,
  options?: { subtitle?: string; mark?: string; minWidth?: number },
): string {
  const mark = options?.mark !== undefined ? options.mark : CLI_MARK;
  const markPart = mark !== "" ? `${style.dim(mark)} ` : "";
  const innerStyled = options?.subtitle
    ? ` ${markPart}${style.bold(title)} ${style.dim("—")} ${style.dim(options.subtitle)} `
    : ` ${markPart}${style.bold(title)} `;
  const innerLen = visibleWidth(innerStyled);

  const cols =
    typeof process.stdout?.columns === "number" && process.stdout.columns > 40
      ? process.stdout.columns
      : 100;
  const minW = options?.minWidth ?? 48;
  const cap = Math.max(minW, cols - 1);
  const natural = innerLen + 2;
  const w = Math.max(minW, Math.min(natural, cap));
  const pad = Math.max(0, w - innerLen);

  const bar = "─".repeat(w);
  return `${style.dim("╭")}${style.dim(bar)}${style.dim("╮")}\n${style.dim("│")}${innerStyled}${" ".repeat(pad)}${style.dim("│")}\n${style.dim("╰")}${style.dim(bar)}${style.dim("╯")}`;
}
