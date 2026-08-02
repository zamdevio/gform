import type { AuthProfileInfo, AuthVerifyStatus } from "../auth/index.js";
import type {
  BrowserOpenId,
  BrowserProbeResult,
  BrowserTargetStatus,
  HostKind,
} from "../system/index.js";
import type { HistoryRecord } from "../artifacts/index.js";

export type DoctorIssueLevel = "ok" | "warn" | "error";

export type DoctorIssue = {
  level: DoctorIssueLevel;
  code: string;
  message: string;
};

export type DoctorBrowserRow = {
  id: BrowserOpenId;
  status: BrowserTargetStatus;
  preferred: boolean;
  label: string;
  path?: string;
};

export type DoctorAuthLiveRow = {
  profile: string;
  ok: boolean;
  inconclusive: boolean;
  detail: string;
  email?: string;
  verdict: string;
};

export type DoctorLastRun = Pick<
  HistoryRecord,
  "ts" | "form" | "status" | "reason" | "runId" | "policy" | "submit"
>;

export type DoctorReport = {
  at: string;
  host: HostKind;
  arch: string;
  node: string;
  /** Playwright package version resolved from the core dependency tree. */
  playwright: string;
  home: string;
  /** True when `$GFORM_HOME` (or its parent) accepts a write probe. */
  homeWritable: boolean;
  layout: {
    forms: boolean;
    artifacts: boolean;
    auth: boolean;
    browsers: boolean;
    history: boolean;
  };
  library: {
    forms: number;
  };
  /** Newest history.jsonl row, if any. */
  lastRun: DoctorLastRun | null;
  browsers: {
    default: BrowserOpenId | null;
    ready: number;
    found: number;
    missing: number;
    rows: DoctorBrowserRow[];
  };
  auth: {
    active: string | null;
    profiles: AuthProfileInfo[];
  };
  /** Present when doctor ran with `--browser` (probes default / first ready). */
  browserProbe?: BrowserProbeResult;
  /** Present only when doctor ran with live auth verify. */
  authLive?: DoctorAuthLiveRow[];
  issues: DoctorIssue[];
  ok: boolean;
};

export type { AuthVerifyStatus };
