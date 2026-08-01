import { describe, expect, it } from "vitest";
import { detectHost } from "../../host.js";
import { getBrowserSetupPlan, listBrowserSetupPlans } from "../setup.js";

describe("browser setup plans", () => {
  it("lists a plan per open id", () => {
    const plans = listBrowserSetupPlans();
    expect(plans.map((p) => p.id)).toEqual([
      "chrome",
      "brave",
      "msedge",
      "chromium",
      "playwright",
    ]);
  });

  it("chrome plan on wsl/linux prefers deb install when not ready", () => {
    const host = detectHost();
    if (host !== "wsl" && host !== "linux") return;
    const plan = getBrowserSetupPlan("chrome", host, "x64");
    if (plan.status === "ready") {
      expect(plan.action).toBe("noop-ready");
    } else {
      expect(plan.action).toBe("install-linux-chrome-deb");
      expect(plan.commands.length).toBeGreaterThan(0);
    }
  });

  it("playwright is noop when ready unless --force", () => {
    const plan = getBrowserSetupPlan("playwright");
    expect(plan.action).toBe("noop-ready");
    const forced = getBrowserSetupPlan("playwright", detectHost(), "x64", {
      force: true,
    });
    expect(forced.action).toBe("install-playwright-chromium");
  });
});
