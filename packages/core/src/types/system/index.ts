export type HostKind = "windows" | "macos" | "linux" | "wsl";

export type BrowserId = "chrome" | "brave" | "msedge" | "chromium";

export type BrowserCandidate = {
  id: BrowserId;
  /** Playwright channel name when usable on this host. */
  channel?: "chrome" | "msedge";
  /** Absolute path for chromium.launch({ executablePath }). */
  executablePath?: string;
  label: string;
};

export type LaunchChannel = "chrome" | "msedge" | "chromium" | "executable";
