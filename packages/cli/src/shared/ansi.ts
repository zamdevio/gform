import { style } from "./style.js";

export const CLI_NAME = "gform";
export const CLI_MARK = "⚡";
export const CLI_ROOT_TAGLINE = "Portable Google Forms automation";

export function stripAnsiVisible(s: string): string {
  return s.replace(/\u001b\[[0-9;]*m/g, "");
}

export function header(title: string, options?: { subtitle?: string; mark?: string; minWidth?: number }): string {
  const mark = options?.mark !== undefined ? options.mark : CLI_MARK;
  const markPart = mark !== "" ? `${style.dim(mark)} ` : "";
  const innerStyled = options?.subtitle
    ? ` ${markPart}${style.bold(title)} ${style.dim("—")} ${style.dim(options.subtitle)} `
    : ` ${markPart}${style.bold(title)} `;
  const innerLen = stripAnsiVisible(innerStyled).length;

  const cols =
    typeof process.stdout?.columns === "number" && process.stdout.columns > 40
      ? process.stdout.columns
      : 100;
  const minW = options?.minWidth ?? 48;
  const cap = Math.max(minW, cols - 2);
  const natural = innerLen + 2;
  const w = Math.max(minW, Math.min(natural, cap));
  const pad = Math.max(0, w - innerLen);

  const bar = "─".repeat(w);
  return `${style.dim("╭")}${style.dim(bar)}${style.dim("╮")}\n${style.dim("│")}${innerStyled}${" ".repeat(pad)}${style.dim("│")}\n${style.dim("╰")}${style.dim(bar)}${style.dim("╯")}`;
}
