import { spawn } from "node:child_process";
import {
  CHROME_SETUP_DEB,
  type BrowserSetupPlan,
} from "@zamdevio/gform-core";
import { linkPath, linkUrl } from "../../shared/link/index.js";
import { logger } from "../../shared/logger/index.js";

function runShell(command: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, {
      shell: true,
      stdio: "inherit",
      env: process.env,
    });
    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
  });
}

/** Execute a setup plan’s commands (host-side; may prompt for sudo). */
export async function executeBrowserSetup(
  plan: BrowserSetupPlan,
): Promise<{ ok: boolean }> {
  if (plan.action === "noop-ready" || plan.action === "manual" || plan.action === "unsupported") {
    logger.warn("Nothing automated to run for this plan.");
    return { ok: plan.action === "noop-ready" };
  }

  if (plan.action === "install-linux-chrome-deb") {
    logger.info(
      `Downloading Chrome .deb → ${linkPath(CHROME_SETUP_DEB.path)} (${linkUrl(CHROME_SETUP_DEB.url)})`,
    );
    const dl = await runShell(
      `wget -O ${CHROME_SETUP_DEB.path} ${CHROME_SETUP_DEB.url}`,
    );
    if (dl !== 0) {
      logger.err("Download failed.");
      return { ok: false };
    }
    logger.info("Installing with apt (sudo may ask for your password)…");
    const apt = await runShell(`sudo apt-get install -y ${CHROME_SETUP_DEB.path}`);
    if (apt !== 0) {
      logger.err("apt install failed.");
      return { ok: false };
    }
    return { ok: true };
  }

  if (plan.action === "install-playwright-chromium") {
    logger.info("Installing Playwright Chromium…");
    const code = await runShell("npx --yes playwright install chromium");
    return { ok: code === 0 };
  }

  return { ok: false };
}
