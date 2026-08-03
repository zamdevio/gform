/** Linux amd64 Chrome .deb used by `browsers setup` (CLI may wget + apt). */
export const CHROME_DEB_URL =
  "https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb";

export const CHROME_DEB_PATH = "/tmp/google-chrome-stable_current_amd64.deb";

export const CHROME_SETUP_DEB = {
  url: CHROME_DEB_URL,
  path: CHROME_DEB_PATH,
} as const;
