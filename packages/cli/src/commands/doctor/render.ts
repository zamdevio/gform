import type { DoctorReport } from "@zamdevio/gform-core";
import { formatVerifyDetailLine, formatVerifyStatus } from "../auth/status.js";
import { listing } from "../../shared/listing/index.js";
import { linkPath, linkifyHttpUrls } from "../../shared/link/index.js";
import { logger } from "../../shared/logger/index.js";
import { style } from "../../shared/style.js";

function markStatus(status: string): string {
  if (status === "ready" || status === "ok" || status === "success") {
    return style.ok(status);
  }
  if (status === "found" || status === "inconclusive" || status === "warn") {
    return style.warn(status);
  }
  if (
    status === "missing" ||
    status === "invalid" ||
    status === "error" ||
    status === "failed"
  ) {
    return style.err(status);
  }
  return style.dim(status);
}

export function renderDoctorReport(report: DoctorReport): void {
  const started = Date.now();

  listing.meta({
    at: report.at,
    home: linkPath(report.home),
    writable: report.homeWritable ? "yes" : "no",
    host: report.host,
    arch: report.arch,
    node: report.node,
    playwright: report.playwright,
    overall: report.ok ? "ok" : "issues",
  });

  listing.blank();
  listing.section("Layout");
  listing.meta({
    forms: report.layout.forms ? "ok" : "missing",
    artifacts: report.layout.artifacts ? "ok" : "missing",
    auth: report.layout.auth ? "ok" : "missing",
    browsers: report.layout.browsers ? "ok" : "missing",
    history: report.layout.history ? "ok" : "missing",
  });

  listing.blank();
  listing.section("Library");
  listing.meta({
    forms: String(report.library.forms),
  });
  if (report.lastRun) {
    listing.blank();
    listing.section("Last run");
    listing.meta({
      when: report.lastRun.ts,
      form: report.lastRun.form,
      status: report.lastRun.status,
      policy: report.lastRun.policy,
      submit: report.lastRun.submit,
      runId: report.lastRun.runId,
      reason: report.lastRun.reason,
    });
    listing.bullet(markStatus(report.lastRun.status));
  } else {
    listing.bullet(style.dim("(no history yet)"));
  }

  listing.blank();
  listing.section("Browsers");
  listing.meta({
    default: report.browsers.default ?? "(auto)",
    ready: String(report.browsers.ready),
    found: String(report.browsers.found),
    missing: String(report.browsers.missing),
  });
  for (const row of report.browsers.rows) {
    const star = row.preferred ? ` ${style.accent("★")}` : "";
    listing.bullet(
      `${style.bold(row.id)}${star}  ${markStatus(row.status)}  ${style.white(row.label)}`,
    );
    if (row.path) listing.detail(style.dim(linkPath(row.path)));
  }

  if (report.browserProbe) {
    listing.blank();
    listing.section("Browser probe");
    const p = report.browserProbe;
    listing.meta({
      id: p.id,
      label: p.label,
      result: p.ok ? "ok" : "fail",
      duration: `${p.durationMs}ms`,
      error: p.error,
    });
    listing.bullet(p.ok ? style.ok("launch ok") : style.err("launch failed"));
  } else {
    listing.blank();
    logger.tip("Pass --browser to headless-probe the default launch browser");
  }

  listing.blank();
  listing.section("Auth (saved)");
  listing.meta({
    active: report.auth.active ?? "(none)",
    profiles: String(report.auth.profiles.length),
  });
  if (!report.auth.profiles.length) {
    listing.bullet(style.dim("(no profiles)"));
  } else {
    for (const p of report.auth.profiles) {
      const mark = p.active ? style.ok("●") : style.dim("○");
      listing.bullet(
        `${style.bold(p.name)}  ${mark}  ${formatVerifyStatus(p.lastVerifyStatus)}  ${p.accountEmail ? style.white(p.accountEmail) : style.dim("(email unknown)")}`,
      );
      listing.detail(formatVerifyDetailLine(p));
    }
  }

  if (report.authLive?.length) {
    listing.blank();
    listing.section("Auth (live verify)");
    for (const row of report.authLive) {
      const st = row.ok
        ? "ok"
        : row.inconclusive
          ? "inconclusive"
          : "invalid";
      listing.bullet(
        `${style.bold(row.profile)}  ${markStatus(st)}  ${row.email ? style.white(row.email) : style.dim("(email unknown)")}`,
      );
      listing.detail(style.dim(linkifyHttpUrls(row.detail)));
    }
  } else {
    listing.blank();
    logger.tip("Saved auth only — pass --auth for live session verify");
  }

  if (report.issues.length) {
    listing.blank();
    listing.section("Issues");
    for (const issue of report.issues) {
      const tag = markStatus(issue.level);
      listing.bullet(`${tag}  ${style.dim(issue.code)}  ${issue.message}`);
    }
  } else {
    listing.blank();
    listing.summary("No issues — host looks healthy for gform");
  }

  listing.footer("doctor", report.ok ? "ok" : "fail", Date.now() - started);
}
