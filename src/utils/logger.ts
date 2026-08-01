import chalk from "chalk";

let debugEnabled = false;
let logSink: ((line: string) => void) | undefined;

export function setDebugEnabled(enabled: boolean): void {
  debugEnabled = enabled;
}

export function isDebugEnabled(): boolean {
  return debugEnabled;
}

export function setLogSink(sink?: (line: string) => void): void {
  logSink = sink;
}

function emit(line: string): void {
  logSink?.(stripAnsi(line));
}

function stripAnsi(value: string): string {
  return value.replace(/\u001b\[[0-9;]*m/g, "");
}

export const logger = {
  info(message: string) {
    const line = `${chalk.cyan("ℹ")} ${message}`;
    console.log(line);
    emit(`INFO ${message}`);
  },
  success(message: string) {
    const line = `${chalk.green("✔")} ${message}`;
    console.log(line);
    emit(`OK ${message}`);
  },
  warn(message: string) {
    const line = `${chalk.yellow("⚠")} ${message}`;
    console.log(line);
    emit(`WARN ${message}`);
  },
  error(message: string) {
    const line = `${chalk.red("✖")} ${message}`;
    console.error(line);
    emit(`ERR ${message}`);
  },
  step(index: number, total: number, message: string) {
    const line = `${chalk.dim(`[${index + 1}/${total}]`)} ${message}`;
    console.log(line);
    emit(`STEP ${index + 1}/${total} ${message}`);
  },
  /** God-tier developer diagnostics — only with --debug. */
  debug(message: string) {
    if (!debugEnabled) return;
    const line = `${chalk.magenta("DBG")} ${message}`;
    console.error(line);
    emit(`DBG ${message}`);
  },
};
