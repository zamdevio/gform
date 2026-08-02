import type {
  BrowserProbeResult,
  BrowserSetupPlan,
  BrowserTargetInfo,
} from "@zamdevio/gform-core";
import {
  detectHost,
  getDefaultBrowserId,
  getGformHome,
  getHostArch,
} from "@zamdevio/gform-core";
import { listing } from "../../shared/listing/index.js";
import { linkPath, linkifyHttpUrls } from "../../shared/link/index.js";
import { style } from "../../shared/style.js";

function markStatus(status: BrowserTargetInfo["status"]): string {
  if (status === "ready") return style.ok("ready");
  if (status === "found") return style.warn("found");
  return style.err("missing");
}

export function renderBrowsersList(targets: BrowserTargetInfo[]): void {
  const started = Date.now();
  const host = detectHost();
  const preferred = getDefaultBrowserId();

  listing.meta({
    home: linkPath(getGformHome()),
    host,
    default: preferred ?? "(auto discovery)",
    targets: String(targets.length),
    ready: String(targets.filter((t) => t.status === "ready").length),
    found: String(targets.filter((t) => t.status === "found").length),
  });

  listing.blank();
  listing.section("Launch targets");
  for (const t of targets) {
    const star = t.preferred ? ` ${style.accent("★")}` : "";
    const head = `${style.bold(t.id)}${star}  ${markStatus(t.status)}  ${style.white(t.label)}`;
    listing.bullet(head);
    if (t.executablePath) {
      listing.detail(linkPath(t.executablePath));
    }
    if (t.note) {
      listing.detail(style.dim(t.note));
    }
  }

  listing.blank();
  if (host === "wsl" && targets.some((t) => t.status === "found")) {
    listing.summary(
      "WSL: found = Windows .exe path only — Playwright CDP usually fails; prefer playwright or Linux Chrome",
    );
  }
  listing.summary(
    preferred
      ? `auth create uses default ${preferred} (override with --open)`
      : "auth create uses auto discovery — set one with: gform browsers default",
  );
  listing.footer("browsers list", "ok", Date.now() - started);
}

export function renderBrowserProbe(result: BrowserProbeResult): void {
  listing.meta({
    host: result.host,
    id: result.id,
    label: result.label,
    result: result.ok ? "ok" : "fail",
    duration: `${result.durationMs}ms`,
  });
  if (result.error) {
    listing.blank();
    for (const line of result.error.split("\n")) {
      if (line.trim()) listing.bullet(style.err(line));
    }
  }
  listing.footer(
    `browsers check ${result.id}`,
    result.ok ? "ok" : "fail",
    result.durationMs,
  );
}

export function renderBrowserDefault(opts: {
  id: string | null;
  cleared?: boolean;
  updatedAt?: string;
}): void {
  const started = Date.now();
  listing.meta({
    home: linkPath(getGformHome()),
    host: detectHost(),
    default: opts.id ?? "(cleared — auto discovery)",
    updated: opts.updatedAt,
  });
  listing.blank();
  if (opts.cleared) {
    listing.summary("Default cleared. auth create will auto-discover again.");
  } else if (opts.id) {
    listing.summary(
      `Default set to ${opts.id}. auth create will log and use this browser.`,
    );
  } else {
    listing.summary("No default set. Use: gform browsers default <id>");
  }
  listing.footer("browsers default", "ok", Date.now() - started);
}

function markAction(action: BrowserSetupPlan["action"]): string {
  switch (action) {
    case "noop-ready":
      return style.ok("ready");
    case "install-linux-chrome-deb":
    case "install-playwright-chromium":
      return style.accent("install");
    case "manual":
      return style.warn("manual");
    case "unsupported":
      return style.err("n/a");
    default:
      return style.dim(action);
  }
}

/** Catalog of setup plans for this host. */
export function renderBrowserSetupCatalog(plans: BrowserSetupPlan[]): void {
  const started = Date.now();
  listing.meta({
    home: linkPath(getGformHome()),
    host: detectHost(),
    arch: getHostArch(),
    plans: String(plans.length),
  });
  listing.blank();
  listing.section("Setup catalog");
  for (const p of plans) {
    listing.bullet(
      `${style.bold(p.id)}  ${markStatus(p.status)}  ${markAction(p.action)}  ${style.white(p.label)}`,
    );
    listing.detail(style.dim(p.headline));
  }
  listing.blank();
  listing.summary("Run a plan: gform browsers setup <id>   (chrome | playwright | …)");
  listing.footer("browsers setup", "ok", Date.now() - started);
}

/** Detail view for one setup plan. */
export function renderBrowserSetupPlan(plan: BrowserSetupPlan): void {
  listing.meta({
    home: linkPath(getGformHome()),
    host: plan.host,
    arch: plan.arch,
    id: plan.id,
    status: plan.status,
    action: plan.action,
    path: plan.executablePath ? linkPath(plan.executablePath) : undefined,
  });
  listing.blank();
  listing.section("Plan");
  listing.bullet(style.white(plan.headline));
  for (const note of plan.notes) {
    listing.detail(style.dim(linkifyHttpUrls(note)));
  }
  if (plan.commands.length) {
    listing.blank();
    listing.section("Commands");
    for (const cmd of plan.commands) {
      listing.bullet(style.accent(cmd));
    }
  }
}
