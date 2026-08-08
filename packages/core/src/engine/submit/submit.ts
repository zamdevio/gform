import type { Locator, Page } from "playwright";
import {
  ActionError,
  SubmitError,
} from "../../utils/errors.js";
import type {
  SubmitClassifyOptions,
  SubmitOutcomeKind,
  SubmitResult,
} from "../../types/submit/index.js";
import { GFORM_BUTTON_JSNAME } from "../../shared/constants/index.js";
import { localIso } from "../../utils/time.js";
import { canAssistRun, assistUntilClear } from "./index.js";
import { hardWallReason, softWallAssistMessage, wallKindForSubmit } from "./walls.js";
import { logger } from "../../utils/logger.js";
import { preferAskChoice } from "../run/prefer-ask.js";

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
    await button.scrollIntoViewIfNeeded().catch(() => undefined);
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

  const confirmationCopy =
    body.includes("your response has been recorded") ||
    body.includes("response has been recorded") ||
    body.includes("thanks for responding") ||
    body.includes("thank you for responding") ||
    body.includes("submit another response") ||
    body.includes("dziękujemy"); // PL common confirmation fragment

  // formResponse URL alone is not enough — wait for confirmation copy so we
  // do not treat a blank/error interstitial as success.
  if (/formresponse/i.test(url)) {
    if (confirmationCopy) {
      return { outcome: "ok", evidence: `url+confirmation · ${url}` };
    }
    if (
      body.includes("no longer accepting") ||
      body.includes("not accepting responses")
    ) {
      return { outcome: "closed", evidence: `formResponse closed · ${url}` };
    }
    if (
      body.includes("already responded") ||
      body.includes("already filled out this form")
    ) {
      return { outcome: "already", evidence: "already-responded on formResponse" };
    }
    // Google sometimes parks on /formResponse while still showing the form +
    // required-field errors (date empty etc.) — that is NOT a recorded response.
    if (
      body.includes("this is a required question") ||
      body.includes("clear form") ||
      (body.includes("submit") && body.includes("required"))
    ) {
      return {
        outcome: "validation",
        evidence: "formResponse URL but form still showing required-field errors",
      };
    }
    // Still painting — let waitForOutcome poll again
    return null;
  }

  if (confirmationCopy) {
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

  // Still on viewform with required-field errors → validation.
  // Prefer formviewer error nodes — signed-in pages often have unrelated [role=alert] / aria-invalid.
  if (/viewform/i.test(url)) {
    const fieldErrors = page.locator(
      [
        ".freebirdFormviewerViewItemsItemErrorMessage",
        "[data-error]",
        'div[role="heading"][aria-describedby] ~ div .RHiWt',
        ".RHiWt",
      ].join(", "),
    );
    const errCount = await fieldErrors
      .filter({ hasNotText: /^\s*$/ })
      .count()
      .catch(() => 0);
    // Fallback: invalid inputs inside the form viewer only
    const invalidInputs = await page
      .locator(
        'form [aria-invalid="true"], .freebirdFormviewerViewFormContent [aria-invalid="true"]',
      )
      .count()
      .catch(() => 0);
    const n = Math.max(errCount, invalidInputs);
    if (n > 0) {
      return { outcome: "validation", evidence: `${n} field error(s) on viewform` };
    }
  }

  return null;
}

async function waitForOutcome(
  page: Page,
  timeoutMs: number,
): Promise<SubmitResult> {
  const deadline = Date.now() + timeoutMs;
  let lastUrl = page.url();

  while (Date.now() < deadline) {
    const probe = await probeSubmitPage(page);
    lastUrl = page.url();
    if (probe) {
      return {
        outcome: probe.outcome,
        evidence: probe.evidence,
        url: lastUrl,
        at: localIso(),
      };
    }
    await page.waitForTimeout(250);
  }

  return {
    outcome: "timeout",
    evidence: `no confirmation within ${timeoutMs}ms`,
    url: lastUrl,
    at: localIso(),
  };
}

/**
 * Click Submit and classify the outcome from URL + DOM facts.
 * Soft walls (captcha/login/validation): optional human assist when TTY + headed.
 * Hard walls: throw after logging — run manifests still capture state upstream.
 * Throws SubmitError when outcome !== ok.
 */
export async function submitAndClassify(
  page: Page,
  options: SubmitClassifyOptions,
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

  let result = await waitForOutcome(page, options.timeoutMs);
  if (result.outcome === "ok") {
    logger.debug("wall · classify · outcome=ok · wall=none");
    return result;
  }

  const wall = wallKindForSubmit(result.outcome);
  logger.debug(
    [
      "wall · classify",
      `outcome=${result.outcome}`,
      `wall=${wall}`,
      result.evidence
        ? `evidence=${result.evidence.replace(/\s+/g, " ").trim().slice(0, 72)}`
        : null,
    ]
      .filter(Boolean)
      .join(" · "),
  );
  const assist = canAssistRun(options);

  if (wall === "soft" && assist) {
    let clearedOk = false;
    await assistUntilClear(softWallAssistMessage(result.outcome), {
      reason: result.outcome,
      check: async () => {
        const again = await waitForOutcome(page, Math.min(8_000, options.timeoutMs));
        result = again;
        if (again.outcome === "ok") {
          clearedOk = true;
          return { clear: true };
        }
        if (wallKindForSubmit(again.outcome) === "hard") {
          return {
            clear: false,
            reason: again.outcome,
            message: hardWallReason(again.outcome, again.evidence),
          };
        }
        return {
          clear: false,
          reason: again.outcome,
          message: softWallAssistMessage(again.outcome),
        };
      },
    });
    if (clearedOk) {
      logger.success("Human assist cleared the wall — submit ok.");
      return result;
    }
  }

  if (wallKindForSubmit(result.outcome) === "hard") {
    logger.error(hardWallReason(result.outcome, result.evidence));
  } else if (wallKindForSubmit(result.outcome) === "soft" && !assist) {
    if (options.preferAsk && options.headed === true) {
      const picked = await preferAskChoice(options, {
        id: "soft-wall-enable-assist",
        question: `soft wall · ${result.outcome} · enable assist?`,
        choices: [
          {
            name: "Enable assist for this wall",
            value: "enable-assist",
            description: softWallAssistMessage(result.outcome),
          },
          {
            name: "Abort run",
            value: "abort",
          },
        ],
        context: {
          outcome: result.outcome,
          headed: true,
        },
      });
      if (picked === "enable-assist") {
        options.assist = true;
        let clearedOk = false;
        await assistUntilClear(softWallAssistMessage(result.outcome), {
          reason: result.outcome,
          check: async () => {
            const again = await waitForOutcome(
              page,
              Math.min(8_000, options.timeoutMs),
            );
            result = again;
            if (again.outcome === "ok") {
              clearedOk = true;
              return { clear: true };
            }
            if (wallKindForSubmit(again.outcome) === "hard") {
              return {
                clear: false,
                reason: again.outcome,
                message: hardWallReason(again.outcome, again.evidence),
              };
            }
            return {
              clear: false,
              reason: again.outcome,
              message: softWallAssistMessage(again.outcome),
            };
          },
        });
        if (clearedOk) {
          logger.success("Human assist cleared the wall — submit ok.");
          return result;
        }
      } else if (picked === "abort" || picked == null) {
        throw new SubmitError(result, { reasonCode: "cancelled" });
      }
    }

    const tip =
      options.headed !== true
        ? `${softWallAssistMessage(result.outcome)} Headless never pauses — re-run with --headed (optionally -ko)${options.preferAsk ? " -pa" : ""}.`
        : `${softWallAssistMessage(result.outcome)} Pass --assist on a TTY with --headed, or fix offline.`;
    logger.warn(tip);
    throw new SubmitError(result, {
      reasonCode:
        options.headed !== true ? "assist-headed-required" : "error",
    });
  }

  throw new SubmitError(result);
}
