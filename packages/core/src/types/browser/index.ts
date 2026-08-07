import type { Browser, BrowserContext, Page } from "playwright";
import type { PreferAskHost } from "../run/index.js";
import type { BrowserOpenId, HostKind, LaunchChannel } from "../system/index.js";

export type BrowserSession = {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  screenshotsDir?: string;
};

export type LaunchOverrides = {
  headed?: boolean;
  auth?: boolean;
  /** Profile name; omit → active profile when `auth` is set. */
  authProfile?: string;
  screenshotsDir?: string;
  /**
   * When true with headed, do not silently fall back to headless on display
   * failure (`--keep-open` needs a visible window).
   */
  requireGui?: boolean;
  preferAsk?: boolean;
  onPreferAsk?: PreferAskHost;
};

export type LaunchResult = {
  browser: Browser;
  channel: LaunchChannel;
  host: HostKind;
  label: string;
  executablePath?: string;
  openId: BrowserOpenId;
  /** Actual launch mode after any headless fallback. */
  headed: boolean;
};

export type LaunchChromiumOpts = {
  headed: boolean;
  slowMo?: number;
  /** Prefer real Chrome/Brave/Edge for Google sign-in (auto chain). */
  preferSystemBrowser?: boolean;
  /** Preferred open id (`--open` or `browsers default`). */
  preferId?: BrowserOpenId;
  /** When preferId is set, throw instead of falling back. */
  requirePreferId?: boolean;
  /**
   * When headed launch fails because the host has no usable GUI/display,
   * retry headless instead of aborting. Auth create should set false.
   */
  allowHeadlessFallback?: boolean;
  preferAsk?: boolean;
  onPreferAsk?: PreferAskHost;
};
