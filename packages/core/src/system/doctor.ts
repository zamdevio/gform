/**
 * Host health snapshot for `gform doctor`.
 */
import { accessSync, constants, existsSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import {
  artifactsDir,
  authDir,
  browsersDir,
  formsLibraryDir,
  getGformHome,
  historyFile,
} from "../paths/home.js";
import { localIso } from "../utils/time.js";
import type {
  DoctorIssue,
  DoctorLastRun,
  DoctorReport,
} from "../types/doctor/index.js";
import { listLibraryForms } from "../config/load.js";
import { readHistory } from "../engine/artifacts/history.js";
import {
  getActiveAuthProfileName,
  listAuthProfiles,
} from "../engine/browser/profiles.js";
import { getDefaultBrowserId } from "./browsers/preference.js";
import { getHostArch, listBrowserTargets } from "./browsers/index.js";
import { detectHost } from "./host.js";

const require = createRequire(import.meta.url);

export function resolvePlaywrightVersion(): string {
  try {
    const pkg = require("playwright/package.json") as { version?: string };
    return pkg.version ?? "unknown";
  } catch {
    return "missing";
  }
}

/** Probe write access under GFORM_HOME (creates parent dirs are not required). */
export function probeHomeWritable(home: string): boolean {
  const target = existsSync(home) ? home : dirname(home);
  try {
    accessSync(target, constants.W_OK);
    const probe = join(target, `.gform-doctor-write-${process.pid}`);
    writeFileSync(probe, "ok", "utf8");
    unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

function lastHistoryRun(home: string): DoctorLastRun | null {
  const rows = readHistory(home);
  if (!rows.length) return null;
  const last = rows[rows.length - 1]!;
  return {
    ts: last.ts,
    form: last.form,
    status: last.status,
    reason: last.reason,
    runId: last.runId,
    policy: last.policy,
    submit: last.submit,
  };
}

export function collectDoctorReport(): DoctorReport {
  const home = getGformHome();
  const host = detectHost();
  const arch = getHostArch();
  const targets = listBrowserTargets(host);
  const preferred = getDefaultBrowserId();
  const profiles = listAuthProfiles(home);
  const active = getActiveAuthProfileName(home);
  const playwright = resolvePlaywrightVersion();
  const homeWritable = probeHomeWritable(home);
  const libraryForms = listLibraryForms(home);
  const lastRun = lastHistoryRun(home);

  const layout = {
    forms: existsSync(formsLibraryDir(home)),
    artifacts: existsSync(artifactsDir(home)),
    auth: existsSync(authDir(home)),
    browsers: existsSync(browsersDir(home)),
    history: existsSync(historyFile(home)),
  };

  const rows = targets.map((t) => ({
    id: t.id,
    status: t.status,
    preferred: t.preferred,
    label: t.label,
    path: t.executablePath,
  }));

  const ready = targets.filter((t) => t.status === "ready").length;
  const found = targets.filter((t) => t.status === "found").length;
  const missing = targets.filter((t) => t.status === "missing").length;

  const issues: DoctorIssue[] = [];

  if (!homeWritable) {
    issues.push({
      level: "error",
      code: "home.not_writable",
      message: `GFORM_HOME is not writable: ${home}`,
    });
  }

  if (playwright === "missing") {
    issues.push({
      level: "error",
      code: "playwright.missing",
      message: "Playwright package not resolvable — reinstall deps (pnpm install).",
    });
  }

  if (!layout.forms || !layout.artifacts || !layout.auth) {
    issues.push({
      level: "warn",
      code: "layout",
      message: "Some GFORM_HOME dirs are missing — they self-heal on next command.",
    });
  }

  if (ready === 0) {
    issues.push({
      level: "error",
      code: "browsers.none_ready",
      message:
        "No Playwright-ready browser. Run: gform browsers setup chrome  (or setup playwright)",
    });
  } else if (preferred) {
    const pref = targets.find((t) => t.id === preferred);
    if (pref && pref.status !== "ready") {
      issues.push({
        level: "warn",
        code: "browsers.default_not_ready",
        message: `Default browser "${preferred}" is ${pref.status} — auth create may fail. Fix: gform browsers setup ${preferred}`,
      });
    }
  } else {
    issues.push({
      level: "warn",
      code: "browsers.no_default",
      message: "No browsers default set — auth create uses auto discovery.",
    });
  }

  if (host === "wsl" && found > 0 && !targets.some((t) => t.id === "chrome" && t.status === "ready")) {
    issues.push({
      level: "warn",
      code: "browsers.wsl_windows_only",
      message:
        "WSL sees Windows browser .exe (found) but no ready Linux Chrome — prefer: gform browsers setup chrome",
    });
  }

  if (!libraryForms.length) {
    issues.push({
      level: "warn",
      code: "library.empty",
      message: "No forms in the library. Run: gform init <url> --name <form>",
    });
  }

  if (lastRun?.status === "failed") {
    issues.push({
      level: "warn",
      code: "history.last_failed",
      message: `Last run failed: ${lastRun.form}${lastRun.reason ? ` — ${lastRun.reason}` : ""}. Inspect: gform run last`,
    });
  }

  if (!profiles.length) {
    issues.push({
      level: "warn",
      code: "auth.none",
      message: "No auth profiles. Run: gform auth create <name>",
    });
  } else {
    if (!active) {
      issues.push({
        level: "warn",
        code: "auth.no_active",
        message: "No active auth profile. Run: gform auth activate <name>",
      });
    }
    for (const p of profiles) {
      if (p.lastVerifyStatus === "invalid") {
        issues.push({
          level: "error",
          code: "auth.invalid",
          message: `Profile "${p.name}" last verify = invalid. Re-create: gform auth create ${p.name}`,
        });
      } else if (p.lastVerifyStatus === "inconclusive") {
        issues.push({
          level: "warn",
          code: "auth.inconclusive",
          message: `Profile "${p.name}" last verify was inconclusive (network/timeout) — retry: gform auth verify ${p.name}`,
        });
      } else if (!p.lastVerifiedAt && p.lastVerifyStatus !== "ok") {
        issues.push({
          level: "warn",
          code: "auth.never_verified",
          message: `Profile "${p.name}" never verified ok. Run: gform auth verify ${p.name}`,
        });
      }
    }
  }

  const ok = !issues.some((i) => i.level === "error");

  return {
    at: localIso(),
    host,
    arch,
    node: process.version,
    playwright,
    home,
    homeWritable,
    layout,
    library: { forms: libraryForms.length },
    lastRun,
    browsers: { default: preferred, ready, found, missing, rows },
    auth: { active, profiles },
    issues,
    ok,
  };
}
