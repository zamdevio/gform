import type { RunEmitter, RunEvent } from "@zamdevio/gform-core";
import { logger } from "../logger/index.js";
import type { CliRunOptions } from "../../types/run/index.js";

export function renderRunEvent(event: RunEvent, run: CliRunOptions): void {
  if (event.type !== "run.message") return;

  if (event.channel === "step") {
    const index = typeof event.data?.index === "number" ? event.data.index : 0;
    const total = typeof event.data?.total === "number" ? event.data.total : 0;
    logger.step(index, total, event.message, run);
    return;
  }

  if (event.channel === "verbose" || event.level === "detail") {
    if (run.debug) logger.debug(event.message, run);
    return;
  }

  switch (event.level) {
    case "info":
      logger.info(event.message, run);
      return;
    case "notice":
      logger.success(event.message, run);
      return;
    case "tip":
      logger.tip(event.message, run);
      return;
    case "warn":
      logger.warn(event.message, run);
      return;
    case "error":
      logger.err(event.message, run);
      return;
  }
}

export function createCliRunEmitter(run: CliRunOptions, next?: RunEmitter): RunEmitter {
  return (event) => {
    renderRunEvent(event, run);
    next?.(event);
  };
}
