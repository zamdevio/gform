import type { RunEmitter, RunEvent } from "@zamdevio/gform-core";
import { linkifyHttpUrls } from "../link/index.js";
import {
  styleDebugAttribution,
  styleRunLayerMessage,
} from "../logger/format.js";
import {
  formatRunFinishedBody,
  formatRunSummaryBody,
} from "../progress/format.js";
import { logger } from "../logger/index.js";
import type { CliRunOptions } from "../../types/run/index.js";

export function renderRunEvent(event: RunEvent, run: CliRunOptions): void {
  if (event.type !== "run.message") return;

  if (event.data?.batchSummary === true) {
    const form =
      typeof event.data.form === "string" ? event.data.form : "form";
    const body = formatRunSummaryBody({
      form,
      total: typeof event.data.total === "number" ? event.data.total : 1,
      success: typeof event.data.success === "number" ? event.data.success : 0,
      failed: typeof event.data.failed === "number" ? event.data.failed : 0,
      skipped: typeof event.data.skipped === "number" ? event.data.skipped : 0,
      aborted: typeof event.data.aborted === "number" ? event.data.aborted : 0,
      variantMode:
        typeof event.data.variantMode === "string" ? event.data.variantMode : null,
      durationMs:
        typeof event.data.durationMs === "number" ? event.data.durationMs : null,
    });
    if (event.level === "warn") {
      logger.warn(body, run);
    } else {
      logger.success(body, run);
    }
    return;
  }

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
    // Core logger.step stores 1-based index in data.index
    const index = typeof event.data?.index === "number" ? event.data.index : 0;
    const total = typeof event.data?.total === "number" ? event.data.total : 0;
    const runIndex =
      typeof event.data?.runIndex === "number" ? event.data.runIndex : null;
    const runTotal =
      typeof event.data?.runTotal === "number"
        ? event.data.runTotal
        : typeof event.data?.totalRuns === "number"
          ? event.data.totalRuns
          : null;
    const body = message.replace(/^\[run \d+\/\d+\]\s*/, "").trim();
    logger.step(index, total, body, run, undefined, { runIndex, runTotal });
    return;
  }

  if (event.channel === "verbose" || event.level === "detail") {
    if (run.debug) logger.debug(styleDebugAttribution(message), run);
    return;
  }

  switch (event.level) {
    case "info":
      logger.info(styleRunLayerMessage(message), run);
      return;
    case "notice":
      if (event.data?.softNotice === true) logger.notice(message, run);
      else logger.success(message, run);
      return;
    case "tip":
      logger.tip(message, run);
      return;
    case "warn":
      logger.warn(styleRunLayerMessage(message), run);
      return;
    case "error":
      logger.err(styleRunLayerMessage(message), run);
      return;
  }
}

export function createCliRunEmitter(run: CliRunOptions, next?: RunEmitter): RunEmitter {
  return (event) => {
    renderRunEvent(event, run);
    next?.(event);
  };
}
