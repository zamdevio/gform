export type HostKind = "windows" | "macos" | "linux" | "wsl";

/** Installed / channel browsers we discover on the host. */
export type BrowserId = "chrome" | "brave" | "msedge" | "chromium";

/**
 * Launch targets for Playwright-controlled windows (`--open`, `browsers default`).
 * `playwright` = bundled Chromium (Chrome for Testing).
 */
export type BrowserOpenId = BrowserId | "playwright";

export type BrowserCandidate = {
  id: BrowserId;
  /** Playwright channel name when usable on this host. */
  channel?: "chrome" | "msedge";
  /** Absolute path for chromium.launch({ executablePath }). */
  executablePath?: string;
  label: string;
};

export type LaunchChannel = "chrome" | "msedge" | "chromium" | "executable";

/** Persisted preferred launch target (`$GFORM_HOME/browsers/default.json`). */
export type BrowserDefaultFile = {
  id: BrowserOpenId;
  updatedAt: string;
};

/** Path/channel discovery status (launchability verified only by `browsers check`). */
export type BrowserTargetStatus = "ready" | "found" | "missing";

/** One row for `gform browsers list`. */
export type BrowserTargetInfo = {
  id: BrowserOpenId;
  label: string;
  /** Path or bundled target exists (not a launch guarantee on WSL→Windows). */
  available: boolean;
  /**
   * `ready` = likely launchable from this host (native / Playwright).
   * `found` = path exists but launch may fail (typical: WSL → Windows .exe).
   * `missing` = not discovered.
   */
  status: BrowserTargetStatus;
  preferred: boolean;
  channel?: "chrome" | "msedge";
  executablePath?: string;
  /** Short hint (e.g. WSL path, bundled). */
  note?: string;
};

export type BrowserProbeResult = {
  id: BrowserOpenId;
  label: string;
  ok: boolean;
  durationMs: number;
  error?: string;
  host: HostKind;
};

/** What `browsers setup` can do for a target on this host. */
export type BrowserSetupAction =
  | "noop-ready"
  | "install-linux-chrome-deb"
  | "install-playwright-chromium"
  | "manual"
  | "unsupported";

export type BrowserSetupPlan = {
  id: BrowserOpenId;
  label: string;
  host: HostKind;
  arch: string;
  status: BrowserTargetStatus;
  executablePath?: string;
  /** gform can guide (and optionally run) setup on this host. */
  setupSupported: boolean;
  action: BrowserSetupAction;
  headline: string;
  notes: string[];
  /** Shell lines to show / optionally execute. */
  commands: string[];
  /** Tip setting browsers default after a successful install. */
  suggestDefault: boolean;
};
