import type { Browser, BrowserContext, Page } from "playwright";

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
};
