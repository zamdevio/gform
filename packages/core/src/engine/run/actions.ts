import type { Locator, Page } from "playwright";
import { ActionError } from "../../utils/errors.js";
import type { SubmitResult } from "../../types/submit/index.js";
import { GFORM_BUTTON_JSNAME } from "../browser/locale.js";
import { submitAndClassify } from "../submit/submit.js";
import { waitForHuman } from "../submit/human.js";
import type { FormOptions, Step } from "../../types/config/index.js";
import type { StepRunOptions } from "../../types/run/index.js";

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
  const heading = page.getByRole("heading", { name: question }).first();
  if ((await heading.count()) === 0) {
    const partial = page
      .getByRole("heading", { name: new RegExp(escapeRegex(question), "i") })
      .first();
    if ((await partial.count()) === 0) {
      throw new ActionError(`Question not found: "${question}"`);
    }
    return partial.locator(
      "xpath=ancestor::div[contains(@role,'listitem') or contains(@class,'Qr7Oae')][1]",
    );
  }

  return heading.locator(
    "xpath=ancestor::div[contains(@role,'listitem') or contains(@class,'Qr7Oae')][1]",
  );
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function selectRadio(page: Page, question: string, value: string): Promise<void> {
  const block = await questionBlock(page, question);
  const option = block.getByRole("radio", { name: value, exact: true });
  if ((await option.count()) === 0) {
    const byText = block.getByText(value, { exact: true }).first();
    if ((await byText.count()) === 0) {
      throw new ActionError(`Radio option "${value}" not found for "${question}"`);
    }
    await byText.click();
    return;
  }
  await option.first().click();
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
  const textbox = block.getByRole("textbox").first();
  if ((await textbox.count()) === 0) {
    throw new ActionError(`Text input not found for "${question}"`);
  }
  await textbox.click({ timeout: 5_000 });
  await textbox.fill(value);
  // Google Forms (esp. signed-in) often needs input/change + blur to bind the value.
  await textbox.evaluate((el, v) => {
    const input = el as unknown as { value: string };
    input.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
  await textbox.press("Tab").catch(() => undefined);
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
    await byText.click();
    return;
  }
  await option.first().click();
}

/** Returns SubmitResult only for submit steps. */
export async function runStep(
  page: Page,
  step: Step,
  options: StepRunOptions,
): Promise<SubmitResult | void> {
  switch (step.action) {
    case "radio":
      await selectRadio(page, step.question, step.value);
      return;
    case "checkbox":
      await selectCheckboxes(page, step.question, step.values);
      return;
    case "text":
      await fillText(page, step.question, step.value);
      return;
    case "select":
      await selectDropdown(page, step.question, step.value);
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
