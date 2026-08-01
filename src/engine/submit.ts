import type { Locator, Page } from "playwright";
import {
  ActionError,
  SubmitError,
  type SubmitOutcomeKind,
  type SubmitResult,
} from "../utils/errors.js";
import type { FormOptions } from "../config/types.js";
import { GFORM_BUTTON_JSNAME } from "./locale.js";
import { localIso } from "../utils/time.js";

async function firstVisible(locators: Locator[]): Promise<Locator> {
  for (const locator of locators) {
    const count = await locator.count();
    for (let i = 0; i < count; i++) {
      const item = locator.nth(i);
      if (await item.isVisible().catch(() => false)) {
        return item;
      }
    }
  }
  throw new ActionError("No visible locator matched");
}

async function clickSubmit(page: Page, names: string[]): Promise<void> {
  const jsname = GFORM_BUTTON_JSNAME.submit;
  const locators: Locator[] = [
    page.locator(`[jsname="${jsname}"]`),
    page.locator(`div[role="button"][jsname="${jsname}"]`),
    ...names.map((name) => page.getByRole("button", { name, exact: true })),
  ];
  try {
    const button = await firstVisible(locators);
    await button.click();
  } catch {
    throw new ActionError(
      `Could not find submit button. Tried jsname=${jsname} and labels: ${names
        .map((n) => `"${n}"`)
        .join(", ")}`,
    );
  }
}

type Probe = { outcome: SubmitOutcomeKind; evidence: string };

async function probeSubmitPage(page: Page): Promise<Probe | null> {
  let url = "";
  let body = "";
  try {
    url = page.url();
    body = ((await page.locator("body").innerText({ timeout: 2000 }).catch(() => "")) || "")
      .toLowerCase();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (/has been closed|Target page|Target context|browser has been closed/i.test(msg)) {
      return { outcome: "error", evidence: "browser/page closed" };
    }
    throw error;
  }

  const lowerUrl = url.toLowerCase();

  if (/formresponse/i.test(url)) {
    return { outcome: "ok", evidence: `url=${url}` };
  }

  if (
    body.includes("your response has been recorded") ||
    body.includes("response has been recorded") ||
    body.includes("thanks for responding") ||
    body.includes("thank you for responding") ||
    body.includes("dziękujemy") // PL common confirmation fragment
  ) {
    return { outcome: "ok", evidence: "confirmation copy" };
  }

  if (
    lowerUrl.includes("closedform") ||
    body.includes("no longer accepting responses") ||
    body.includes("not accepting responses")
  ) {
    return { outcome: "closed", evidence: `url=${url}` };
  }

  if (
    body.includes("already responded") ||
    body.includes("already filled out this form") ||
    body.includes("you've already responded")
  ) {
    return { outcome: "already", evidence: "already-responded page" };
  }

  if (
    lowerUrl.includes("accounts.google.com") ||
    body.includes("you need permission") ||
    body.includes("sign in to continue") ||
    (body.includes("sign in required") && !body.includes("sign in to google to save"))
  ) {
    return { outcome: "login", evidence: `url=${url}` };
  }

  const captchaFrame = page.frameLocator('iframe[src*="recaptcha"], iframe[title*="reCAPTCHA"]');
  const captchaVisible = await captchaFrame
    .locator("body")
    .count()
    .then((n) => n > 0)
    .catch(() => false);
  if (
    captchaVisible ||
    body.includes("unusual traffic") ||
    body.includes("recaptcha") ||
    body.includes("i'm not a robot") ||
    (await page.locator(".g-recaptcha, #recaptcha").count().catch(() => 0)) > 0
  ) {
    return { outcome: "captcha", evidence: "captcha / unusual traffic" };
  }

  // Still on viewform with required-field errors → validation
  if (/viewform/i.test(url)) {
    const errCount = await page
      .locator(
        '[role="alert"], .RHiWt, [aria-invalid="true"], .freebirdFormviewerViewItemsItemErrorMessage',
      )
      .count()
      .catch(() => 0);
    if (errCount > 0) {
      return { outcome: "validation", evidence: `${errCount} field error(s) on viewform` };
    }
  }

  return null;
}

/**
 * Click Submit and classify the outcome from URL + DOM facts.
 * Throws SubmitError when outcome !== ok.
 */
export async function submitAndClassify(
  page: Page,
  options: FormOptions,
): Promise<SubmitResult> {
  const at = localIso();
  try {
    await clickSubmit(page, options.labels.submit);
  } catch (error) {
    if (error instanceof ActionError) throw error;
    const msg = error instanceof Error ? error.message : String(error);
    const result: SubmitResult = {
      outcome: "error",
      evidence: msg,
      at,
      url: page.url(),
    };
    throw new SubmitError(result, { cause: error });
  }

  const deadline = Date.now() + options.timeoutMs;
  let lastUrl = page.url();

  while (Date.now() < deadline) {
    const probe = await probeSubmitPage(page);
    lastUrl = page.url();
    if (probe) {
      const result: SubmitResult = {
        outcome: probe.outcome,
        evidence: probe.evidence,
        url: lastUrl,
        at: localIso(),
      };
      if (result.outcome === "ok") return result;
      throw new SubmitError(result);
    }
    await page.waitForTimeout(250);
  }

  const result: SubmitResult = {
    outcome: "timeout",
    evidence: `no confirmation within ${options.timeoutMs}ms`,
    url: lastUrl,
    at: localIso(),
  };
  throw new SubmitError(result);
}
