import type { Command } from "commander";
import {
  collectDoctorReport,
  getDefaultBrowserId,
  listAuthProfiles,
  listBrowserTargets,
  parseBrowserOpenId,
  probeBrowser,
  verifyAuthProfile,
  type BrowserOpenId,
  type DoctorAuthLiveRow,
  type DoctorReport,
} from "@zamdevio/gform-core";
import { getCliRunOptions } from "../../shared/run-options.js";
import { logger } from "../../shared/logger/index.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { renderDoctorReport } from "./render.js";

function printReport(report: DoctorReport, asJson: boolean, durationMs: number): void {
  const run = getCliRunOptions();
  if (asJson || run.json) {
    console.log(
      run.jsonPretty !== false
        ? JSON.stringify(report, null, 2)
        : JSON.stringify(report),
    );
  } else {
    renderDoctorReport(report, durationMs);
  }
  if (!report.ok) process.exitCode = 1;
}

/** Prefer browsers default; else first ready target. */
function resolveProbeId(explicit?: string): BrowserOpenId | null {
  if (explicit?.trim()) return parseBrowserOpenId(explicit);
  const preferred = getDefaultBrowserId();
  if (preferred) return preferred;
  const ready = listBrowserTargets().find((t) => t.status === "ready");
  return ready?.id ?? null;
}

export function registerDoctorCommand(program: Command): void {
  program
    .command("doctor")
    .description(
      "Host health: layout, browsers, library, saved auth (optional --auth / --browser)",
    )
    .option(
      "--auth",
      "Live-verify each auth profile session (updates profile meta)",
      false,
    )
    .option(
      "--browser [id]",
      "Headless launch-probe default browser (or pass an id: chrome|playwright|…)",
    )
    .option("--headless", "When using --auth, run verify without a window", false)
    .option("--json", "JSON output", false)
    .action(
      async (opts: {
        auth: boolean;
        browser?: string | true;
        headless: boolean;
        json: boolean;
      }) => {
        const timer = attachWallTimer();
        try {
        let report = collectDoctorReport();

        const wantBrowser = opts.browser === true || typeof opts.browser === "string";
        if (wantBrowser) {
          const explicit =
            typeof opts.browser === "string" && opts.browser.trim()
              ? opts.browser
              : undefined;
          const id = resolveProbeId(explicit);
          if (!id) {
            logger.warn(
              "No browser to probe — set a default: gform browsers default chrome",
            );
            report.issues.push({
              level: "error",
              code: "browsers.probe_none",
              message: "No default/ready browser to probe with --browser.",
            });
            report.ok = false;
          } else {
            logger.info(`Probing browser "${id}" (headless launch)…`);
            const probe = await probeBrowser(id);
            report.browserProbe = probe;
            if (probe.ok) {
              logger.success(
                `${probe.id}: launch ok (${probe.durationMs}ms) — ${probe.label}`,
              );
            } else {
              logger.err(
                `${probe.id}: launch failed (${probe.durationMs}ms) — ${probe.error ?? "unknown"}`,
              );
              report.issues.push({
                level: "error",
                code: "browsers.probe_failed",
                message: `Browser probe failed for "${probe.id}": ${probe.error ?? "unknown"}. Fix: gform browsers setup ${probe.id}`,
              });
              report.ok = false;
            }
          }
        }

        if (opts.auth) {
          const profiles = listAuthProfiles();
          if (!profiles.length) {
            logger.warn("No auth profiles to live-verify.");
          } else {
            logger.info(`Live-verifying ${profiles.length} auth profile(s)…`);
            const live: DoctorAuthLiveRow[] = [];
            for (const p of profiles) {
              logger.info(`verify ${p.name}…`);
              const result = await verifyAuthProfile({
                profile: p.name,
                headed: !opts.headless,
              });
              live.push({
                profile: result.profile,
                ok: result.ok,
                inconclusive: result.inconclusive,
                detail: result.detail,
                email: result.session.email,
                verdict: result.session.verdict,
              });
              if (result.ok) logger.success(`${p.name}: ${result.detail}`);
              else if (result.inconclusive) {
                logger.warn(`${p.name}: ${result.detail}`);
              } else logger.err(`${p.name}: ${result.detail}`);
            }

            const liveRows = live;
            const browserProbe = report.browserProbe;
            report = collectDoctorReport();
            report.browserProbe = browserProbe;
            report.authLive = liveRows;
            for (const row of liveRows) {
              if (!row.ok && !row.inconclusive) {
                report.issues.push({
                  level: "error",
                  code: "auth.live_invalid",
                  message: `Live verify: "${row.profile}" is signed out — recreate the profile.`,
                });
                report.ok = false;
              } else if (row.inconclusive) {
                report.issues.push({
                  level: "warn",
                  code: "auth.live_inconclusive",
                  message: `Live verify: "${row.profile}" inconclusive (network/timeout) — not marked invalid.`,
                });
              }
            }
            if (browserProbe && !browserProbe.ok) {
              report.issues.push({
                level: "error",
                code: "browsers.probe_failed",
                message: `Browser probe failed for "${browserProbe.id}": ${browserProbe.error ?? "unknown"}. Fix: gform browsers setup ${browserProbe.id}`,
              });
              report.ok = false;
            }
          }
        }

        printReport(report, opts.json, timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );
}
