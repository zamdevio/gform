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
  authPath?: string;
  screenshotsDir?: string;
};
