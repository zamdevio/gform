import { BROWSER_OPEN_IDS } from "../../shared/constants/index.js";
import type {
  BrowserCandidate,
  BrowserId,
  BrowserOpenId,
  BrowserTargetInfo,
  HostKind,
} from "../../types/system/index.js";
import { detectHost } from "../host.js";
import { listBrowserCandidates } from "./discover.js";
import { getDefaultBrowserId } from "./preference.js";

const LABELS: Record<BrowserOpenId, string> = {
  chrome: "Google Chrome",
  brave: "Brave",
  msedge: "Microsoft Edge",
  chromium: "Chromium",
  playwright: "Playwright Chromium",
};

/** Windows browser .exe reached via WSL `/mnt/<drive>/…` — CDP launch usually fails. */
export function isWslWindowsExe(path?: string): boolean {
  return Boolean(path && /^\/mnt\/[a-z]\//i.test(path));
}

/** Prefer native/Linux paths over WSL `/mnt/<drive>/` Windows .exe. */
function preferCandidate(prev: BrowserCandidate, next: BrowserCandidate): BrowserCandidate {
  const prevWin = isWslWindowsExe(prev.executablePath);
  const nextWin = isWslWindowsExe(next.executablePath);
  if (prevWin && !nextWin) return next;
  if (!prevWin && nextWin) return prev;
  return prev;
}

/** Best candidate per BrowserId (native/Linux wins over WSL Windows .exe). */
export function bestCandidateById(
  host: HostKind = detectHost(),
): Map<BrowserId, BrowserCandidate> {
  const map = new Map<BrowserId, BrowserCandidate>();
  for (const c of listBrowserCandidates(host)) {
    const prev = map.get(c.id);
    if (!prev) map.set(c.id, c);
    else map.set(c.id, preferCandidate(prev, c));
  }
  return map;
}

export function listBrowserTargets(host: HostKind = detectHost()): BrowserTargetInfo[] {
  const preferred = getDefaultBrowserId();
  const byId = bestCandidateById(host);

  return BROWSER_OPEN_IDS.map((id) => {
    if (id === "playwright") {
      return {
        id,
        label: LABELS.playwright,
        available: true,
        status: "ready" as const,
        preferred: preferred === "playwright",
        note: "bundled · Chrome for Testing (Google often blocks sign-in)",
      };
    }
    const c = byId.get(id);
    if (!c) {
      return {
        id,
        label: LABELS[id],
        available: false,
        status: "missing" as const,
        preferred: preferred === id,
        note: "not found on this host",
      };
    }

    const wslWin = host === "wsl" && isWslWindowsExe(c.executablePath);
    return {
      id,
      label: c.label,
      available: true,
      status: wslWin ? ("found" as const) : ("ready" as const),
      preferred: preferred === id,
      channel: c.channel,
      executablePath: c.executablePath,
      note: wslWin
        ? "path found · Playwright often cannot CDP-control Windows .exe from WSL — run: gform browsers check"
        : c.channel
          ? `channel=${c.channel}`
          : c.executablePath
            ? "executable"
            : undefined,
    };
  });
}

export function findCandidateForOpenId(
  id: BrowserOpenId,
  host: HostKind = detectHost(),
): BrowserCandidate | null {
  if (id === "playwright") return null;
  return bestCandidateById(host).get(id) ?? null;
}

export function browserOpenLabel(id: BrowserOpenId): string {
  if (id === "playwright") return LABELS.playwright;
  return bestCandidateById().get(id)?.label ?? LABELS[id];
}
