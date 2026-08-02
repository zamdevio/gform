import type { RunEmitter, RunEvent } from "@zamdevio/gform-core";
import { linkifyHttpUrls } from "../link/index.js";
import { formatRunFinishedBody } from "../progress/format-finished.js";
import { logger } from "../logger/index.js";
import type { CliRunOptions } from "../../types/run/index.js";

export function renderRunEvent(event: RunEvent, run: CliRunOptions): void {
  if (event.type !== "run.message") return;

  if (event.data?.runFinished === true) {
    const form =
      typeof event.data.form === "string" ? event.data.form : "form";
    const body = formatRunFinishedBody({
      runIndex: typeof event.data.runIndex === "number" ? event.data.runIndex : null,
      total: typeof event.data.total === "number" ? event.data.total : null,
      form,
      submit: typeof event.data.submit === "string" ? event.data.submit : "n/a",
    });
    logger.success(body, run);
    return;
  }

  const message = linkifyHttpUrls(event.message);

  if (event.channel === "step") {
    const index = typeof event.data?.index === "number" ? event.data.index : 0;
    const total = typeof event.data?.total === "number" ? event.data.total : 0;
    logger.step(index, total, message, run);
    return;
  }

  if (event.channel === "verbose" || event.level === "detail") {
    if (run.debug) logger.debug(message, run);
    return;
  }

  switch (event.level) {
    case "info":
      logger.info(message, run);
      return;
    case "notice":
      logger.success(message, run);
      return;
    case "tip":
      logger.tip(message, run);
      return;
    case "warn":
      logger.warn(message, run);
      return;
    case "error":
      logger.err(message, run);
      return;
  }
}

export function createCliRunEmitter(run: CliRunOptions, next?: RunEmitter): RunEmitter {
  return (event) => {
    renderRunEvent(event, run);
    next?.(event);
  };
}
