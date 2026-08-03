import type { Locator, Page } from "playwright";
import { ActionError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import type { SubmitResult } from "../../types/submit/index.js";
import { GFORM_BUTTON_JSNAME } from "../browser/locale.js";
import { submitAndClassify } from "../submit/submit.js";
import { canAssistHuman, waitForHuman } from "../submit/human.js";
import type { Step } from "../../types/config/index.js";
import type { StepRunOptions } from "../../types/run/index.js";
import { escapeRegex, splitQuestionTitle } from "./question.js";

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

async function clickNamedButton(
  page: Page,
  names: string[],
  kind: keyof typeof GFORM_BUTTON_JSNAME,
): Promise<void> {
  const jsname = GFORM_BUTTON_JSNAME[kind];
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
      `Could not find ${kind} button. Tried jsname=${jsname} and labels: ${names
        .map((n) => `"${n}"`)
        .join(", ")}`,
    );
  }
}

async function questionBlock(page: Page, question: string): Promise<Locator> {
  const { heading, rowHint } = splitQuestionTitle(question);
  const block = await findQuestionBlock(page, heading);
  if (!rowHint) return block;

  // Grid row: narrow to the row that labels this option set
  const row = block
    .locator('[role="row"], [role="group"], div')
    .filter({ hasText: new RegExp(`^\\s*${escapeRegex(rowHint)}\\s*$`, "i") })
    .or(block.getByText(rowHint, { exact: true }))
    .first();
  if ((await row.count()) > 0 && (await row.isVisible().catch(() => false))) {
    return row;
  }
  // Fall back to full block — radio lookup still uses the value
  return block;
}

async function findQuestionBlock(page: Page, question: string): Promise<Locator> {
  const heading = page.getByRole("heading", { name: question }).first();
  if ((await heading.count()) === 0) {
    const partial = page
      .getByRole("heading", { name: new RegExp(escapeRegex(question), "i") })
      .first();
    if ((await partial.count()) === 0) {
      // Some widgets expose the title as a label / legend instead of a heading
      const byLabel = page.getByText(question, { exact: true }).first();
      if ((await byLabel.count()) === 0) {
        throw new ActionError(`Question not found: "${question}"`);
      }
      return byLabel.locator(
        "xpath=ancestor::div[contains(@role,'listitem') or contains(@class,'Qr7Oae')][1]",
      );
    }
    return partial.locator(
      "xpath=ancestor::div[contains(@role,'listitem') or contains(@class,'Qr7Oae')][1]",
    );
  }

  return heading.locator(
    "xpath=ancestor::div[contains(@role,'listitem') or contains(@class,'Qr7Oae')][1]",
  );
}

/**
 * Click a single-choice control: radio, linear scale, or star rating.
 * Tries role=radio, exact text, aria-label, then rating-ish buttons.
 */
async function selectRadio(page: Page, question: string, value: string): Promise<void> {
  const block = await questionBlock(page, question);

  const radioExact = block.getByRole("radio", { name: value, exact: true });
  if ((await radioExact.count()) > 0) {
    await radioExact.first().click();
    return;
  }

  const radioLabel = block.locator(
    `[role="radio"][aria-label="${cssEscape(value)}"], [role="radio"][data-value="${cssEscape(value)}"]`,
  );
  if ((await radioLabel.count()) > 0) {
    await radioLabel.first().click();
    return;
  }

  const byText = block.getByText(value, { exact: true }).first();
  if ((await byText.count()) > 0 && (await byText.isVisible().catch(() => false))) {
    await byText.click();
    return;
  }

  // Star / rating widgets sometimes expose buttons or images, not radios
  const ratingBtn = block
    .getByRole("button", { name: value, exact: true })
    .or(block.locator(`[aria-label="${cssEscape(value)}"]`))
    .first();
  if ((await ratingBtn.count()) > 0) {
    await ratingBtn.click();
    return;
  }

  throw new ActionError(`Radio/rating option "${value}" not found for "${question}"`);
}

function cssEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

async function selectCheckboxes(
  page: Page,
  question: string,
  values: string[],
): Promise<void> {
  const block = await questionBlock(page, question);
  for (const value of values) {
    const option = block.getByRole("checkbox", { name: value, exact: true });
    if ((await option.count()) === 0) {
      const byText = block.getByText(value, { exact: true }).first();
      if ((await byText.count()) === 0) {
        throw new ActionError(`Checkbox "${value}" not found for "${question}"`);
      }
      await byText.click();
      continue;
    }
    await option.first().click();
  }
}

async function fillText(page: Page, question: string, value: string): Promise<void> {
  const block = await questionBlock(page, question);

  const candidates: Locator[] = [
    block.getByRole("textbox"),
    block.locator('input[type="text"], input[type="email"], input[type="tel"], input[type="url"], input:not([type]), textarea'),
    block.locator('input[type="date"], input[type="time"], input[type="datetime-local"]'),
    block.getByRole("spinbutton"),
  ];

  let input: Locator | null = null;
  for (const loc of candidates) {
    const count = await loc.count();
    for (let i = 0; i < count; i++) {
      const item = loc.nth(i);
      if (await item.isVisible().catch(() => false)) {
        input = item;
        break;
      }
    }
    if (input) break;
  }

  if (!input) {
    throw new ActionError(`Text/date/time input not found for "${question}"`);
  }

  await input.click({ timeout: 5_000 });
  await input.fill(value).catch(async () => {
    // Some date/time controls reject fill(); set value + events instead
    await input!.evaluate((el, v) => {
      const node = el as unknown as { value: string };
      node.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
  });
  await input.evaluate((el, v) => {
    const node = el as unknown as { value: string };
    if (node.value !== v) {
      node.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, value);
  await input.press("Tab").catch(() => undefined);
}

async function selectDropdown(page: Page, question: string, value: string): Promise<void> {
  const block = await questionBlock(page, question);
  const combo = block.getByRole("listbox").or(block.getByRole("combobox")).first();

  if ((await combo.count()) > 0) {
    await combo.click();
  } else {
    const trigger = block
      .locator('[role="listbox"], [aria-haspopup="listbox"], .MocG8c')
      .first();
    if ((await trigger.count()) === 0) {
      throw new ActionError(`Dropdown not found for "${question}"`);
    }
    await trigger.click();
  }

  const option = page.getByRole("option", { name: value, exact: true });
  if ((await option.count()) === 0) {
    const byText = page.getByText(value, { exact: true }).last();
    if ((await byText.count()) === 0) {
      throw new ActionError(`Dropdown option "${value}" not found for "${question}"`);
    }
    await byText.click();
    return;
  }
  await option.first().click();
}

/**
 * Soft-degrade: on headed+assist, pause for the operator instead of aborting the batch.
 * Headless / --no-assist still throws (clear ActionError).
 */
async function withFillAssist(
  options: StepRunOptions,
  label: string,
  run: () => Promise<void>,
): Promise<void> {
  try {
    await run();
  } catch (error) {
    if (!(error instanceof ActionError)) throw error;
    if (!canAssistHuman(options.assist) || options.headed !== true) {
      throw error;
    }
    logger.warn(`Fill soft-wall · ${label}: ${error.message}`);
    await waitForHuman(
      `Could not fill automatically — fix "${label}" in the browser, then press Enter to continue.`,
    );
  }
}

/** Returns SubmitResult only for submit steps. */
export async function runStep(
  page: Page,
  step: Step,
  options: StepRunOptions,
): Promise<SubmitResult | void> {
  switch (step.action) {
    case "radio":
      await withFillAssist(options, step.question, () =>
        selectRadio(page, step.question, step.value),
      );
      return;
    case "checkbox":
      await withFillAssist(options, step.question, () =>
        selectCheckboxes(page, step.question, step.values),
      );
      return;
    case "text":
      await withFillAssist(options, step.question, () =>
        fillText(page, step.question, step.value),
      );
      return;
    case "select":
      await withFillAssist(options, step.question, () =>
        selectDropdown(page, step.question, step.value),
      );
      return;
    case "next":
      await clickNamedButton(page, options.labels.next, "next");
      await page.waitForLoadState("domcontentloaded");
      return;
    case "back":
      await clickNamedButton(page, options.labels.back, "back");
      await page.waitForLoadState("domcontentloaded");
      return;
    case "submit":
      return submitAndClassify(page, options);
    case "pause":
      await waitForHuman(
        step.message ??
          "Paused for a manual step (file upload, tricky field, etc.) — finish it in the browser.",
      );
      return;
    case "wait":
      await new Promise((resolve) => setTimeout(resolve, step.ms));
      return;
    default: {
      const _exhaustive: never = step;
      throw new ActionError(`Unhandled action: ${JSON.stringify(_exhaustive)}`);
    }
  }
}
