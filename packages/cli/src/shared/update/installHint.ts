import { CLI_PACKAGE_NAME } from "../constants/update.js";
import { logger } from "../logger/index.js";
import { style } from "../style.js";
import type { CliRunOptions } from "../../types/run/index.js";
import type { LoggerMask } from "../../types/logger/index.js";

/** One styled line: pnpm first, then npm. */
export function formatGlobalInstallHintLine(packageName = CLI_PACKAGE_NAME): string {
  return (
    `${style.blue("pnpm")} add -g ${packageName}@latest or ` +
    `${style.blue("npm")} install -g ${packageName}@latest`
  );
}

export function printGlobalInstallHints(
  run?: CliRunOptions,
  mask?: LoggerMask,
  level: "info" | "notice" = "notice",
): void {
  const line = formatGlobalInstallHintLine();
  if (level === "info") {
    logger.info(line, run, mask);
  } else {
    logger.notice(line, run, mask);
  }
}
