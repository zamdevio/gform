import type { Locator, Page } from "playwright";
import { ActionError } from "../../utils/errors.js";
import { logger } from "../../utils/logger.js";
import type { SubmitResult } from "../../types/submit/index.js";
import { GFORM_BUTTON_JSNAME } from "../../shared/constants/index.js";
import { submitAndClassify } from "../submit/submit.js";
import {
  canAssistRun,
  assistHeadedRequiredMessage,
  assistNeedTip,
  classifyAssistNeed,
  waitForHuman,
  assistUntilClear,
  readAssistPageState,
  isAssistPageDead,
  assistAdvancedMessage,
} from "../submit/index.js";
import type { Step } from "../../types/config/index.js";
import type { StepRunOptions } from "../../types/run/index.js";
import { preferAskChoice, preferAskText } from "./prefer-ask.js";
import { escapeRegex, normalizeDateValue, parseClockValue, parseDateParts, splitQuestionTitle } from "./question.js";
import {
  persistArtifactContent,
  fileStepHasSource,
  parseDriveFileId,
  resolveConfiguredFileSource,
  fetchDriveFile,
  matchAccept,
} from "../../content/index.js";
import { createFileAttachSniffer } from "./file-attach.js";
import { attachFileToFormsQuestion } from "./file-upload.js";
import type { FileAttachSniff } from "../../types/index.js";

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
  // Prefer listitem rows that contain an exact heading — avoids form titles like
  // "Document upload smoke" matching question "Document".
  const inItem = page
    .locator('[role="listitem"].Qr7Oae, [role="listitem"]')
    .filter({
      has: page.getByRole("heading", { name: question, exact: true }),
    })
    .first();
  if ((await inItem.count()) > 0) return inItem;

  const heading = page.getByRole("heading", { name: question, exact: true }).first();
  if ((await heading.count()) === 0) {
    const partial = page
      .getByRole("heading", { name: new RegExp(`^\\s*${escapeRegex(question)}\\s*$`, "i") })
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
    const fromPartial = partial.locator(
      "xpath=ancestor::div[contains(@role,'listitem') or contains(@class,'Qr7Oae')][1]",
    );
    if ((await fromPartial.count()) > 0) return fromPartial;
    throw new ActionError(`Question block not found for: "${question}"`);
  }

  const fromExact = heading.locator(
    "xpath=ancestor::div[contains(@role,'listitem') or contains(@class,'Qr7Oae')][1]",
  );
  if ((await fromExact.count()) > 0) return fromExact;

  throw new ActionError(
    `Question heading found but not inside a form listitem: "${question}"`,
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
    await ensureChoiceOn(page, radioExact.first(), value, "radio");
    return;
  }

  const radioLabel = block.locator(
    `[role="radio"][aria-label="${cssEscape(value)}"], [role="radio"][data-value="${cssEscape(value)}"]`,
  );
  if ((await radioLabel.count()) > 0) {
    await ensureChoiceOn(page, radioLabel.first(), value, "radio");
    return;
  }

  const byText = block.getByText(value, { exact: true }).first();
  if ((await byText.count()) > 0 && (await byText.isVisible().catch(() => false))) {
    const near = byText
      .locator("xpath=ancestor::*[.//*[@role='radio']][1]//*[@role='radio']")
      .first();
    if ((await near.count()) > 0) {
      await ensureChoiceOn(page, near, value, "radio");
      return;
    }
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

async function choiceIsOn(loc: Locator): Promise<boolean> {
  const aria = await loc.getAttribute("aria-checked").catch(() => null);
  if (aria === "true") return true;
  if (aria === "false") return false;
  return loc.isChecked().catch(() => false);
}

/** Click until aria-checked sticks (Forms radio/checkbox flake under headless). */
async function ensureChoiceOn(
  page: Page,
  loc: Locator,
  label: string,
  kind: "checkbox" | "radio",
): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (await choiceIsOn(loc)) return;
    await loc.scrollIntoViewIfNeeded().catch(() => undefined);
    await loc.click({ timeout: 5_000 }).catch(() => undefined);
    await page.waitForTimeout(80);
    if (await choiceIsOn(loc)) return;
    await loc.focus().catch(() => undefined);
    await page.keyboard.press("Space").catch(() => undefined);
    await page.waitForTimeout(80);
    if (await choiceIsOn(loc)) return;
  }
  throw new ActionError(
    kind === "checkbox"
      ? `Checkbox "${label}" did not stay checked`
      : `Radio "${label}" did not stay selected`,
  );
}

async function selectCheckboxes(
  page: Page,
  question: string,
  values: string[],
): Promise<void> {
  const block = await questionBlock(page, question);
  for (const value of values) {
    const byRole = block.getByRole("checkbox", { name: value, exact: true });
    if ((await byRole.count()) > 0) {
      await ensureChoiceOn(page, byRole.first(), value, "checkbox");
      continue;
    }

    // Grid cells often expose "Row N response to Column M" (or similar) aria-labels
    const byAria = block.locator(
      `[role="checkbox"][aria-label*="${cssEscape(value)}"]`,
    );
    if ((await byAria.count()) > 0) {
      await ensureChoiceOn(page, byAria.first(), value, "checkbox");
      continue;
    }

    const byText = block.getByText(value, { exact: true }).first();
    if ((await byText.count()) > 0 && (await byText.isVisible().catch(() => false))) {
      // Prefer the nearest checkbox to the label text
      const near = byText
        .locator(
          "xpath=ancestor::*[.//*[@role='checkbox']][1]//*[@role='checkbox']",
        )
        .first();
      if ((await near.count()) > 0) {
        await ensureChoiceOn(page, near, value, "checkbox");
        continue;
      }
    }

    throw new ActionError(`Checkbox "${value}" not found for "${question}"`);
  }
}

async function fillOneControl(input: Locator, value: string): Promise<void> {
  await input.click({ timeout: 5_000 });
  await input.fill(value).catch(async () => {
    await input.evaluate((el, v) => {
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

async function firstVisibleIn(
  locs: Locator[],
): Promise<Locator | null> {
  for (const loc of locs) {
    const count = await loc.count();
    for (let i = 0; i < count; i++) {
      const item = loc.nth(i);
      if (await item.isVisible().catch(() => false)) return item;
    }
  }
  return null;
}

/**
 * Google Forms time widgets are Hour + Minute text fields (`__ : __`),
 * not a single input[type=time].
 */
async function fillFormsTime(
  block: Locator,
  hour: string,
  minute: string,
): Promise<boolean> {
  const hourLoc = await firstVisibleIn([
    block.getByLabel(/^hour$/i),
    block.locator('input[aria-label*="Hour" i]'),
    block.getByRole("textbox", { name: /^hour$/i }),
    block.getByRole("spinbutton", { name: /^hour$/i }),
  ]);
  const minuteLoc = await firstVisibleIn([
    block.getByLabel(/^minute$/i),
    block.locator('input[aria-label*="Minute" i]'),
    block.getByRole("textbox", { name: /^minute$/i }),
    block.getByRole("spinbutton", { name: /^minute$/i }),
  ]);
  if (!hourLoc || !minuteLoc) return false;
  await fillOneControl(hourLoc, hour);
  await fillOneControl(minuteLoc, minute);
  return true;
}

/**
 * Google Forms date widgets are usually Month + Day + Year fields
 * (placeholder mm / dd / yyyy), not one textbox that accepts `01/15/2026`.
 */
async function fillFormsDate(
  page: Page,
  block: Locator,
  month: string,
  day: string,
  year: string,
): Promise<boolean> {
  const monthLoc = await firstVisibleIn([
    block.getByLabel(/^month$/i),
    block.locator('input[aria-label*="Month" i]'),
    block.getByRole("textbox", { name: /^month$/i }),
    block.getByRole("spinbutton", { name: /^month$/i }),
  ]);
  const dayLoc = await firstVisibleIn([
    block.getByLabel(/^day$/i),
    block.locator('input[aria-label*="Day" i]'),
    block.getByRole("textbox", { name: /^day$/i }),
    block.getByRole("spinbutton", { name: /^day$/i }),
  ]);
  const yearLoc = await firstVisibleIn([
    block.getByLabel(/^year$/i),
    block.locator('input[aria-label*="Year" i]'),
    block.getByRole("textbox", { name: /^year$/i }),
    block.getByRole("spinbutton", { name: /^year$/i }),
  ]);
  if (monthLoc && dayLoc && yearLoc) {
    await fillOneControl(monthLoc, month);
    await fillOneControl(dayLoc, day);
    await fillOneControl(yearLoc, year);
    // Verify at least month stuck — empty date is the silent submit killer.
    const mVal = await monthLoc.inputValue().catch(() => "");
    if (!mVal || !/\d/.test(mVal)) {
      await monthLoc.click({ clickCount: 3 }).catch(() => undefined);
      await page.keyboard.type(month, { delay: 40 });
      await dayLoc.click({ clickCount: 3 }).catch(() => undefined);
      await page.keyboard.type(day, { delay: 40 });
      await yearLoc.click({ clickCount: 3 }).catch(() => undefined);
      await page.keyboard.type(year, { delay: 40 });
      await yearLoc.press("Tab").catch(() => undefined);
    }
    const again = await monthLoc.inputValue().catch(() => "");
    return Boolean(again && /\d/.test(again));
  }

  // Single date field (native or masked)
  const single = await firstVisibleIn([
    block.locator('input[type="date"]'),
    block.getByLabel(/^date$/i),
    block.locator('input[aria-label*="Date" i]'),
    block.getByPlaceholder(/mm\/dd\/yyyy/i),
  ]);
  if (!single) return false;
  const asIso = `${year}-${month}-${day}`;
  const asUs = `${month}/${day}/${year}`;
  await single.click({ timeout: 5_000 });
  await single.fill("").catch(() => undefined);
  // Prefer typing the locale string — fill() often leaves Forms masks empty.
  await page.keyboard.type(asUs, { delay: 35 });
  await single.press("Tab").catch(() => undefined);
  let got = await single.inputValue().catch(() => "");
  if (!got || !/\d/.test(got)) {
    await single.fill(asIso).catch(() => undefined);
    await single.press("Tab").catch(() => undefined);
    got = await single.inputValue().catch(() => "");
  }
  return Boolean(got && /\d/.test(got));
}

async function fillText(page: Page, question: string, value: string): Promise<void> {
  const block = await questionBlock(page, question);
  const clock = parseClockValue(value);
  if (clock) {
    const ok = await fillFormsTime(block, clock.hour, clock.minute);
    if (ok) return;
  }

  const dateParts = parseDateParts(value);
  if (dateParts) {
    const ok = await fillFormsDate(
      page,
      block,
      dateParts.month,
      dateParts.day,
      dateParts.year,
    );
    if (ok) return;
    throw new ActionError(
      `Date "${normalizeDateValue(value)}" did not stick for "${question}" (Forms Month/Day/Year or date field stayed empty)`,
    );
  }

  const filled = normalizeDateValue(value);

  const candidates: Locator[] = [
    block.getByRole("textbox"),
    block.locator(
      'input[type="text"], input[type="email"], input[type="tel"], input[type="url"], input:not([type]), textarea',
    ),
    block.locator('input[type="date"], input[type="time"], input[type="datetime-local"]'),
    block.getByRole("spinbutton"),
    block.locator("input"),
  ];

  const input = await firstVisibleIn(candidates);
  if (!input) {
    throw new ActionError(`Text/date/time input not found for "${question}"`);
  }

  await fillOneControl(input, filled);
}

async function selectDropdown(page: Page, question: string, value: string): Promise<void> {
  const block = await questionBlock(page, question);
  const combo = block.getByRole("listbox").or(block.getByRole("combobox")).first();
  const attr = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

  async function openMenu(): Promise<Locator> {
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
    const menu = page.locator('[jsname="V68bde"]');
    await menu.waitFor({ state: "visible", timeout: 8_000 });
    return menu;
  }

  async function readSelected(): Promise<string | null> {
    return combo
      .locator('[role="option"][aria-selected="true"]')
      .first()
      .getAttribute("data-value")
      .catch(() => null);
  }

  async function optionIndex(menu: Locator, want: string): Promise<number> {
    const options = menu.locator('[role="option"]');
    const total = await options.count();
    for (let i = 0; i < total; i += 1) {
      const dv = await options.nth(i).getAttribute("data-value");
      if (dv === want) return i;
    }
    return -1;
  }

  // Up to 3 strategies — Forms listboxes often keep a stale aria-selected under headless.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const menu = await openMenu();
    const targetIndex = await optionIndex(menu, value);
    if (targetIndex < 0) {
      throw new ActionError(`Dropdown option "${value}" not found for "${question}"`);
    }

    if (attempt === 0) {
      // Absolute keyboard from top — never ArrowDown relative to a stale Option N.
      await combo.focus().catch(() => undefined);
      await page.keyboard.press("Home").catch(() => undefined);
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press("ArrowUp");
      }
      for (let i = 0; i < targetIndex; i += 1) {
        await page.keyboard.press("ArrowDown");
      }
      await page.keyboard.press("Enter");
    } else if (attempt === 1) {
      // Click the option itself (scroll + force).
      const option = menu.locator(`[role="option"][data-value="${attr}"]`).first();
      await option.scrollIntoViewIfNeeded().catch(() => undefined);
      await option.click({ force: true, timeout: 5_000 }).catch(async () => {
        const box = await option.boundingBox();
        if (box) {
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, {
            delay: 40,
          });
        }
      });
    } else {
      // Relative Arrow from the currently selected index (after a re-open).
      const options = menu.locator('[role="option"]');
      const total = await options.count();
      let current = 0;
      for (let i = 0; i < total; i += 1) {
        const sel = await options.nth(i).getAttribute("aria-selected");
        if (sel === "true") {
          current = i;
          break;
        }
      }
      const delta = targetIndex - current;
      await combo.focus().catch(() => undefined);
      if (delta > 0) {
        for (let i = 0; i < delta; i += 1) await page.keyboard.press("ArrowDown");
      } else if (delta < 0) {
        for (let i = 0; i < -delta; i += 1) await page.keyboard.press("ArrowUp");
      }
      await page.keyboard.press("Enter");
    }

    await menu.waitFor({ state: "hidden", timeout: 5_000 }).catch(() => undefined);
    await page.waitForTimeout(80);
    const selected = await readSelected();
    if (selected === value) return;
  }

  const again = await readSelected();
  throw new ActionError(
    `Dropdown option "${value}" did not stick for "${question}" (selected="${again ?? "none"}")`,
  );
}

/**
 * Soft-degrade: on headed+assist, pause for the operator instead of aborting.
 * Before pausing on "Question not found", try one chrome-only Next (title page
 * with no inputs) — works headed and headless, no human wait.
 */
async function pageHasAnswerControls(page: Page): Promise<boolean> {
  // Keep in sync with fillable widgets — missing a type lets chrome-only
  // auto-next skip a real answer page (date/time/file-only sections).
  const n = await page
    .locator(
      [
        'input[type="text"]',
        'input[type="email"]',
        'input[type="number"]',
        'input[type="tel"]',
        'input[type="url"]',
        'input[type="date"]',
        'input[type="time"]',
        'input[type="file"]',
        "textarea",
        '[role="radio"]',
        '[role="checkbox"]',
        '[role="listbox"]',
        '[role="combobox"]',
        '[role="spinbutton"]',
        '[data-value][role="option"]',
        '[aria-label="Add File"], [aria-label="Add file"]',
        '[role="list"][aria-label="Selected files"]',
      ].join(", "),
    )
    .count()
    .catch(() => 0);
  if (n > 0) return true;
  // Upload chrome sometimes exposes only a button label
  const uploadBtn = await page
    .getByRole("button", { name: /^add file$/i })
    .count()
    .catch(() => 0);
  return uploadBtn > 0;
}

async function tryChromeOnlyNext(
  page: Page,
  labels: StepRunOptions["labels"],
): Promise<boolean> {
  if (await pageHasAnswerControls(page)) return false;
  try {
    await clickNamedButton(page, labels.next, "next");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(400);
    logger.info("Auto-next: chrome-only page (no answer controls) → advanced");
    return true;
  } catch {
    return false;
  }
}

async function questionHeadingVisible(page: Page, question: string): Promise<boolean> {
  const { heading } = splitQuestionTitle(question);
  const exact = page.getByRole("heading", { name: heading, exact: true });
  if ((await exact.count()) > 0 && (await exact.first().isVisible().catch(() => false))) {
    return true;
  }
  const anchored = page.getByRole("heading", {
    name: new RegExp(`^\\s*${escapeRegex(heading)}\\s*$`, "i"),
  });
  return (
    (await anchored.count()) > 0 &&
    (await anchored.first().isVisible().catch(() => false))
  );
}

/** Visible question titles — used to detect whether Next actually advanced. */
async function pageQuestionMarker(page: Page): Promise<string> {
  const texts = await page
    .getByRole("heading")
    .allTextContents()
    .catch(() => [] as string[]);
  const cleaned = texts
    .map((t) => t.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 8);
  return `${page.url()}::${cleaned.join("|")}`;
}

async function formsRequiredErrors(page: Page): Promise<string[]> {
  // English primary; a few common locales so failed-Next detection is not EN-only.
  const nodes = page.getByText(
    /this is a required question|esta pregunta es obligatoria|cette question est obligatoire|diese frage ist erforderlich|esta pergunta é obrigat[oó]ria/i,
  );
  const n = await nodes.count().catch(() => 0);
  const out: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const t = (await nodes.nth(i).innerText().catch(() => "")).trim();
    if (t) out.push(t);
  }
  if (out.length) return out;
  // Fallback: Forms often marks invalid controls with aria-invalid
  const invalid = await page.locator('[aria-invalid="true"]').count().catch(() => 0);
  if (invalid > 0) return [`${invalid} invalid field(s) on page`];
  return out;
}

/**
 * Wait briefly for a question to appear after navigation (paint race).
 * Returns true if found without clicking Next.
 */
async function waitForQuestionPaint(
  page: Page,
  question: string,
  attempts = 8,
): Promise<boolean> {
  for (let i = 0; i < attempts; i += 1) {
    if (await questionHeadingVisible(page, question)) return true;
    try {
      const { heading } = splitQuestionTitle(question);
      await findQuestionBlock(page, heading);
      return true;
    } catch {
      /* not yet */
    }
    await page.waitForTimeout(120 + i * 80);
  }
  return false;
}

/**
 * Click Next and require either a page change or a clear validation error.
 */
async function clickNextExpectAdvance(
  page: Page,
  labels: StepRunOptions["labels"],
): Promise<void> {
  const before = await pageQuestionMarker(page);
  await clickNamedButton(page, labels.next, "next");
  await page.waitForLoadState("domcontentloaded");

  for (let i = 0; i < 10; i += 1) {
    await page.waitForTimeout(120);
    const required = await formsRequiredErrors(page);
    if (required.length) {
      throw new ActionError(
        `Next blocked — required field still empty (${required[0]}). Earlier checkbox/radio may not have stuck; re-run or use --headed.`,
      );
    }
    const after = await pageQuestionMarker(page);
    if (after !== before) return;
  }

  const required = await formsRequiredErrors(page);
  throw new ActionError(
    required.length
      ? `Next did not advance — ${required[0]}`
      : "Next did not advance (still on the same page after wait)",
  );
}

/** Advance Next while the target question is missing (capped) — multi-section seek. */
async function seekQuestionViaNext(
  page: Page,
  question: string,
  labels: StepRunOptions["labels"],
  maxAdvances = 5,
): Promise<boolean> {
  for (let i = 0; i < maxAdvances; i += 1) {
    if (await waitForQuestionPaint(page, question, 3)) return true;

    const required = await formsRequiredErrors(page);
    if (required.length) {
      logger.warn(
        `Auto-next stopped — page has required-field errors (${required[0]}); not seeking further`,
      );
      return false;
    }

    const before = await pageQuestionMarker(page);
    try {
      await clickNamedButton(page, labels.next, "next");
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(280);
      logger.info(`Auto-next: seeking "${question}" (advance ${i + 1}/${maxAdvances})`);
    } catch {
      return await questionHeadingVisible(page, question);
    }

    const after = await pageQuestionMarker(page);
    if (after === before) {
      const again = await formsRequiredErrors(page);
      logger.warn(
        again.length
          ? `Auto-next stopped — Next did not advance (${again[0]})`
          : "Auto-next stopped — Next did not advance (same page)",
      );
      return false;
    }
  }
  return waitForQuestionPaint(page, question, 4);
}

async function withFillAssist(
  page: Page,
  options: StepRunOptions,
  label: string,
  run: () => Promise<void>,
): Promise<void> {
  try {
    await run();
    return;
  } catch (caught) {
    if (!(caught instanceof ActionError)) throw caught;
    let error: ActionError = caught;

    const missing = /question not found/i.test(error.message);
    if (missing) {
      // Paint race after Next — wait before clicking more Nexts.
      if (await waitForQuestionPaint(page, label)) {
        try {
          await run();
          return;
        } catch (retryError) {
          if (!(retryError instanceof ActionError)) throw retryError;
          error = retryError;
        }
      } else if (await tryChromeOnlyNext(page, options.labels)) {
        try {
          await run();
          return;
        } catch (retryError) {
          if (!(retryError instanceof ActionError)) throw retryError;
          error = retryError;
        }
      } else if (await seekQuestionViaNext(page, label, options.labels)) {
        try {
          await run();
          return;
        } catch (retryError) {
          if (!(retryError instanceof ActionError)) throw retryError;
          error = retryError;
        }
      }

      // Enrich "not found" when validation kept us on the prior page
      const required = await formsRequiredErrors(page);
      if (required.length && /question not found/i.test(error.message)) {
        error = new ActionError(
          `${error.message} (still on prior page — ${required[0]}; a checkbox/radio may not have stuck)`,
          { cause: error },
        );
      }
    }

    if (!canAssistRun(options)) {
      const need = classifyAssistNeed(error.message, { action: "fill" });
      if (options.headed !== true && need !== "none") {
        const tip =
          assistNeedTip(need, { label: label, tipKind: "fill" }) ??
          assistHeadedRequiredMessage(`fill "${label}"`, "fill");
        logger.warn(
          `fill · "${label}" · assist ${need} · headless — stopping`,
          { assistNeed: need, assistDecision: "stop" },
        );
        throw new ActionError(`${error.message}\n  Tip: ${tip}`, {
          cause: error,
          reasonCode: need === "required" ? "assist-headed-required" : "error",
        });
      }
      throw error;
    }

    const before = await readAssistPageState(page);
    if (isAssistPageDead(before.phase)) {
      throw new ActionError(assistAdvancedMessage(before), {
        reasonCode: "assist-advanced",
      });
    }

    const need = classifyAssistNeed(error.message, { action: "fill" });
    logger.warn(
      `fill · "${label}" · assist ${need} · pausing for human`,
      { assistNeed: need, assistDecision: "continue" },
    );

    await assistUntilClear(
      `Could not fill automatically — fix "${label}" in the browser (worker paused / not filling), then press Enter to re-check.`,
      {
        reason: "fill",
        watch: {
          intervalMs: 700,
          poll: async () => {
            const now = await readAssistPageState(page);
            if (isAssistPageDead(now.phase)) {
              return {
                status: "stop" as const,
                message: assistAdvancedMessage(now),
                reasonCode: "assist-advanced" as const,
              };
            }
            if (
              now.phase === "fillable" &&
              now.fingerprint !== before.fingerprint
            ) {
              return {
                status: "warn" as const,
                message:
                  "Page changed during fill assist — press Enter when the field is fixed, or stop if you already submitted",
              };
            }
            return { status: "ok" as const };
          },
        },
        check: async () => {
          const now = await readAssistPageState(page);
          if (isAssistPageDead(now.phase)) {
            throw new ActionError(assistAdvancedMessage(now), {
              reasonCode: "assist-advanced",
            });
          }
          try {
            await run();
            return { clear: true };
          } catch (retryError) {
            if (!(retryError instanceof ActionError)) throw retryError;
            const msg = retryError.message;
            if (/question not found/i.test(msg)) {
              if (await tryChromeOnlyNext(page, options.labels)) {
                try {
                  await run();
                  return { clear: true };
                } catch {
                  /* fall through */
                }
              }
              if (await seekQuestionViaNext(page, label, options.labels)) {
                try {
                  await run();
                  return { clear: true };
                } catch (e2) {
                  if (e2 instanceof ActionError) {
                    return {
                      clear: false,
                      reason: "fill",
                      message: `Still cannot fill "${label}": ${e2.message}. Fix in the browser, then Enter.`,
                    };
                  }
                  throw e2;
                }
              }
            }
            return {
              clear: false,
              reason: "fill",
              message: `Still cannot fill "${label}": ${msg}. Fix in the browser, then Enter.`,
            };
          }
        },
      },
    );
  }
}

async function trySetInputFiles(
  page: Page,
  question: string,
  absolutePath: string,
): Promise<boolean> {
  const block = await questionBlock(page, question);
  const result = await attachFileToFormsQuestion(page, block, absolutePath);
  if (result.ok) {
    logger.debug(
      `content · decide · "${question}" · attached via ${result.via ?? "dom"}`,
    );
  }
  return result.ok;
}

async function inspectFileAttachment(
  page: Page,
  question: string,
): Promise<FileAttachSniff> {
  try {
    return await page.evaluate(createFileAttachSniffer(), question);
  } catch {
    return { attached: false };
  }
}

async function persistAssistedFile(opts: {
  page: Page;
  step: Extract<Step, { action: "file" }>;
  attached: FileAttachSniff;
  resolvedForPersist?: Awaited<
    ReturnType<typeof resolveConfiguredFileSource>
  >;
  live?: string[];
  runDir?: string;
  onContent?: StepRunOptions["onContent"];
}): Promise<void> {
  const { attached, step, live } = opts;
  const nameBit = attached.filename ? ` · ${attached.filename}` : "";
  logger.notice(
    `content · assisted · ${step.question}${nameBit} · via ${attached.via ?? "dom"}`,
  );

  if (opts.resolvedForPersist && opts.runDir) {
    opts.onContent?.(
      persistArtifactContent({
        runDir: opts.runDir,
        question: step.question,
        resolved: opts.resolvedForPersist,
        accept: step.accept ?? live,
        status: "assisted",
      }),
    );
    return;
  }

  // My Drive chip: best-effort download via signed-in session → content/
  if (attached.driveId && opts.runDir) {
    try {
      const resolved = await fetchDriveFile({
        fileId: attached.driveId,
        filename: attached.filename,
        mimeHint: attached.mime,
        request: opts.page.context().request,
      });
      const match = matchAccept({
        mime: resolved.mime,
        filename: resolved.filename,
        yamlAccept: step.accept,
        liveAccept: live,
      });
      if (!match.ok) {
        logger.warn(
          `content · drive · mime/accept mismatch (${match.reason}) — keeping metadata only`,
        );
      } else {
        opts.onContent?.(
          persistArtifactContent({
            runDir: opts.runDir,
            question: step.question,
            resolved,
            accept: step.accept ?? live,
            status: "assisted",
          }),
        );
        return;
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.warn(
        `content · drive · fetch failed — metadata only (${msg})`,
      );
    }
  } else if (!attached.driveId) {
    logger.notice(
      `content · no Drive id to fetch — metadata only; set source.type local|gdrive|remote to persist under content/`,
    );
  }

  opts.onContent?.({
    question: step.question,
    source: attached.filename
      ? `(assist · ${attached.filename})`
      : attached.driveId
        ? `(assist · drive:${attached.driveId})`
        : "(assist)",
    sourceKind: attached.driveId ? "drive" : "local",
    path: "",
    sha256: "",
    mime: attached.mime || guessMimeFromName(attached.filename),
    bytes: 0,
    accept: step.accept ?? live,
    status: "assisted",
  });
}

async function skipFileStep(
  step: Extract<Step, { action: "file" }>,
  options: StepRunOptions,
  reason: string,
): Promise<void> {
  logger.warn(`content · skipped · ${step.question} · ${reason}`);
  options.onContent?.({
    question: step.question,
    source: "(none)",
    sourceKind: "local",
    path: "",
    sha256: "",
    mime: "",
    bytes: 0,
    accept: step.accept ?? options.liveAcceptByQuestion?.[step.question],
    status: "skipped",
  });
}

/**
 * Prefer-ask before auto assist / fail when file auto-upload cannot proceed.
 * Returns `assist` to continue, `skip` after recording skip, or throws on abort.
 */
async function preferAskFileAssistFallback(
  step: Extract<Step, { action: "file" }>,
  options: StepRunOptions,
  why: string,
): Promise<"assist" | "skipped"> {
  const headed = options.headed === true;
  const choices = headed
    ? ([
        {
          name: "Assist in browser",
          value: "assist" as const,
          description: "Pause for a headed upload, then press Enter",
        },
        {
          name: "Skip this file step",
          value: "skip" as const,
          description: "Mark skipped and continue the run",
        },
        {
          name: "Abort run",
          value: "abort" as const,
        },
      ] as const)
    : ([
        {
          name: "Skip this file step",
          value: "skip" as const,
          description: "Mark skipped and continue (headless cannot assist)",
        },
        {
          name: "Abort run",
          value: "abort" as const,
          description: "Stop now — re-run with --headed -pa to assist",
        },
      ] as const);

  const picked = await preferAskChoice(options, {
    id: "file-assist-fallback",
    question: `content · ${step.question} · ${why}`,
    choices: [...choices],
    context: {
      question: step.question,
      headed,
      assist: Boolean(options.assist),
    },
  });

  if (picked === "assist") {
    options.assist = true;
    return "assist";
  }
  if (picked === "skip") {
    await skipFileStep(step, options, `prefer-ask · ${why}`);
    return "skipped";
  }
  if (picked === "abort") {
    throw new ActionError(`prefer-ask · aborted · ${step.question} · ${why}`, {
      reasonCode: "cancelled",
    });
  }
  throw new ActionError(`prefer-ask · cancelled · ${step.question}`, {
    reasonCode: "cancelled",
  });
}

type FileResolveKind = "mime" | "size" | "fetch";

function classifyFileResolveFail(msg: string): FileResolveKind {
  if (/∉ accept|mime/i.test(msg)) return "mime";
  if (/maxBytes|exceeds/i.test(msg)) return "size";
  return "fetch";
}

function withRematchedFileSource(
  step: Extract<Step, { action: "file" }>,
  source: NonNullable<Extract<Step, { action: "file" }>["source"]>,
  maxBytes?: number,
): Extract<Step, { action: "file" }> {
  return {
    ...step,
    source,
    pool: undefined,
    urls: undefined,
    ...(maxBytes != null ? { maxBytes } : {}),
  };
}

/**
 * Mime / size / fetch fail under `-pa`: rematch source, raise maxBytes, assist, skip, or abort.
 */
async function preferAskFileResolveFail(
  step: Extract<Step, { action: "file" }>,
  options: StepRunOptions,
  errorMsg: string,
): Promise<
  | { kind: "retry"; step: Extract<Step, { action: "file" }> }
  | { kind: "assist" }
  | { kind: "skipped" }
> {
  const failKind = classifyFileResolveFail(errorMsg);
  const headed = options.headed === true;
  const choices: Array<{ name: string; value: string; description?: string }> = [
    { name: "Pick another local path", value: "rematch-local" },
    { name: "Use a Drive file id", value: "rematch-gdrive-id" },
    { name: "Use a Drive share link", value: "rematch-gdrive-link" },
    { name: "Use a remote URL", value: "rematch-remote" },
  ];
  if (failKind === "size") {
    choices.push({
      name: "Raise maxBytes for this step",
      value: "raise-max",
      description: "Enter a larger byte limit, then retry the same source",
    });
  }
  if (headed) {
    choices.push({
      name: "Assist in browser",
      value: "assist",
      description: "Pause for a headed upload",
    });
  }
  choices.push(
    { name: "Skip this file step", value: "skip" },
    { name: "Abort run", value: "abort" },
  );

  const picked = await preferAskChoice(options, {
    id: "file-resolve-fail",
    question: `content · ${step.question} · ${errorMsg}`,
    choices,
    context: { question: step.question, failKind, headed },
  });

  if (picked === "skip") {
    await skipFileStep(step, options, `prefer-ask · ${errorMsg}`);
    return { kind: "skipped" };
  }
  if (picked === "assist") {
    options.assist = true;
    return { kind: "assist" };
  }
  if (picked === "abort" || picked == null) {
    throw new ActionError(`prefer-ask · aborted · ${step.question} · ${errorMsg}`, {
      reasonCode: "cancelled",
    });
  }

  if (picked === "raise-max") {
    const raw = await preferAskText(options, {
      id: "file-max-bytes",
      question: `New maxBytes for "${step.question}"`,
      default: step.maxBytes != null ? String(step.maxBytes) : undefined,
    });
    if (!raw) {
      throw new ActionError(`prefer-ask · cancelled · ${step.question}`, {
        reasonCode: "cancelled",
      });
    }
    const n = Number.parseInt(raw, 10);
    if (!Number.isFinite(n) || n < 1) {
      throw new ActionError(
        `prefer-ask · invalid maxBytes "${raw}" for ${step.question}`,
        { reasonCode: "error" },
      );
    }
    const source =
      step.source ??
      (step.pool?.[0]
        ? { type: "local" as const, path: step.pool[0]! }
        : step.urls?.[0]
          ? { type: "remote" as const, url: step.urls[0]! }
          : null);
    if (!source) {
      throw new ActionError(
        `prefer-ask · raise maxBytes needs an existing source on ${step.question}`,
        { reasonCode: "error" },
      );
    }
    return { kind: "retry", step: withRematchedFileSource(step, source, n) };
  }

  if (picked === "rematch-local") {
    const pathVal = await preferAskText(options, {
      id: "file-local-path",
      question: `Local path for "${step.question}"`,
    });
    if (!pathVal) {
      throw new ActionError(`prefer-ask · cancelled · ${step.question}`, {
        reasonCode: "cancelled",
      });
    }
    return {
      kind: "retry",
      step: withRematchedFileSource(step, { type: "local", path: pathVal }),
    };
  }

  if (picked === "rematch-gdrive-id") {
    const id = await preferAskText(options, {
      id: "file-gdrive-id",
      question: `Drive file id for "${step.question}"`,
    });
    if (!id) {
      throw new ActionError(`prefer-ask · cancelled · ${step.question}`, {
        reasonCode: "cancelled",
      });
    }
    return {
      kind: "retry",
      step: withRematchedFileSource(step, { type: "gdrive", id }),
    };
  }

  if (picked === "rematch-gdrive-link") {
    const link = await preferAskText(options, {
      id: "file-gdrive-link",
      question: `Drive share link for "${step.question}"`,
    });
    if (!link) {
      throw new ActionError(`prefer-ask · cancelled · ${step.question}`, {
        reasonCode: "cancelled",
      });
    }
    if (!parseDriveFileId(link)) {
      throw new ActionError(
        `prefer-ask · could not parse Drive file id from link for ${step.question}`,
        { reasonCode: "error" },
      );
    }
    return {
      kind: "retry",
      step: withRematchedFileSource(step, { type: "gdrive", link }),
    };
  }

  if (picked === "rematch-remote") {
    const url = await preferAskText(options, {
      id: "file-remote-url",
      question: `Remote URL for "${step.question}"`,
    });
    if (!url) {
      throw new ActionError(`prefer-ask · cancelled · ${step.question}`, {
        reasonCode: "cancelled",
      });
    }
    return {
      kind: "retry",
      step: withRematchedFileSource(step, { type: "remote", url }),
    };
  }

  throw new ActionError(`prefer-ask · cancelled · ${step.question}`, {
    reasonCode: "cancelled",
  });
}


async function fillFileStep(
  page: Page,
  step: Extract<Step, { action: "file" }>,
  options: StepRunOptions,
): Promise<void> {
  const live = options.liveAcceptByQuestion?.[step.question];
  const hasSource = fileStepHasSource(step);
  let resolvedForPersist: Awaited<
    ReturnType<typeof resolveConfiguredFileSource>
  > | undefined;

  if (hasSource) {
    try {
      resolvedForPersist = await resolveConfiguredFileSource({
        step,
        liveAccept: live,
        request: page.context().request,
      });
      const set = await trySetInputFiles(
        page,
        step.question,
        resolvedForPersist.absolutePath,
      );
      if (set) {
        logger.debug(
          `fill · file question="${step.question}" input=found setInputFiles=ok mime=${resolvedForPersist.mime}`,
        );
        if (options.runDir) {
          options.onContent?.(
            persistArtifactContent({
              runDir: options.runDir,
              question: step.question,
              resolved: resolvedForPersist,
              accept: step.accept ?? live,
              status: "uploaded",
            }),
          );
        }
        return;
      }
      // Race: picker setFiles sometimes paints the chip after we give up
      const late = await inspectFileAttachment(page, step.question);
      if (late.attached) {
        logger.debug(
          `content · decide · "${step.question}" · uploaded (chip appeared late) · ${late.filename ?? resolvedForPersist.mime}`,
        );
        if (options.runDir) {
          options.onContent?.(
            persistArtifactContent({
              runDir: options.runDir,
              question: step.question,
              resolved: resolvedForPersist,
              accept: step.accept ?? live,
              status: "uploaded",
            }),
          );
        }
        return;
      }
      const fallbackWhy = "no settable file input";
      logger.warn(
        `content · decide · "${step.question}" · ${fallbackWhy} — ${
          canAssistRun(options)
            ? "falling back to headed assist"
            : options.headed === true
              ? "cannot assist (need a TTY for Enter)"
              : "cannot assist headless"
        }`,
        { contentDecide: "assist-fallback" },
      );
      if (options.preferAsk) {
        const next = await preferAskFileAssistFallback(step, options, fallbackWhy);
        if (next === "skipped") return;
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (error instanceof ActionError && error.reasonCode === "cancelled") {
        throw error;
      }
      if (
        options.preferAsk &&
        /∉ accept|maxBytes|exceeds|mime mismatch|could not|ENOTFOUND|404|HTTP|fetch|resolve/i.test(
          msg,
        )
      ) {
        logger.warn(
          `content · decide · "${step.question}" · resolve failed (${msg})`,
          {
            contentDecide: /∉ accept|mime/i.test(msg)
              ? "mime-fail"
              : /maxBytes|exceeds/i.test(msg)
                ? "size-fail"
                : "assist-fallback",
          },
        );
        const next = await preferAskFileResolveFail(step, options, msg);
        if (next.kind === "skipped") return;
        if (next.kind === "assist") {
          // fall through to assist path below
        } else {
          await fillFileStep(page, next.step, options);
          return;
        }
      } else if (/∉ accept/.test(msg)) {
        const tip =
          "Widen accept (category or .ext), or sync from the live form: gform verify <form> --check -A";
        throw new ActionError(`${msg}\n  Tip: ${tip}`, {
          cause: error,
          reasonCode: "error",
        });
      } else {
        if (!canAssistRun(options) && !options.preferAsk) throw error;
        logger.warn(
          `content · decide · "${step.question}" · auto source failed (${msg}) — falling back to assist`,
          { contentDecide: "assist-fallback" },
        );
        if (options.preferAsk) {
          const next = await preferAskFileAssistFallback(
            step,
            options,
            `auto source failed (${msg})`,
          );
          if (next === "skipped") return;
        } else if (!canAssistRun(options)) {
          throw error;
        }
      }
    }
  }

  if (!canAssistRun(options)) {
    if (options.preferAsk) {
      const why = hasSource
        ? "configured source could not auto-apply"
        : "no source — assist-only";
      const next = await preferAskFileAssistFallback(step, options, why);
      if (next === "skipped") return;
      if (!canAssistRun(options)) {
        throw new ActionError(
          assistHeadedRequiredMessage(
            hasSource
              ? `file "${step.question}" (configured source could not auto-apply)`
              : `file "${step.question}" (no source — assist-only)`,
            "file",
          ),
          { reasonCode: "assist-headed-required" },
        );
      }
    } else {
      throw new ActionError(
        assistHeadedRequiredMessage(
          hasSource
            ? `file "${step.question}" (configured source could not auto-apply)`
            : `file "${step.question}" (no source — assist-only)`,
          "file",
        ),
        { reasonCode: "assist-headed-required" },
      );
    }
  }

  if (!hasSource) {
    if (options.preferAsk) {
      const next = await preferAskFileAssistFallback(
        step,
        options,
        "assist-only (no source.type)",
      );
      if (next === "skipped") return;
    } else {
      logger.debug(
        `content · decide · "${step.question}" · assist-only (no source.type) — waiting for human`,
      );
    }
  }

  const before = await readAssistPageState(page);
  if (isAssistPageDead(before.phase)) {
    throw new ActionError(assistAdvancedMessage(before), {
      reasonCode: "assist-advanced",
    });
  }

  await waitForHuman(
    step.message ??
      `Upload file for "${step.question}" in the browser (worker idle), then press Enter.`,
    {
      reason: "file",
      watch: {
        intervalMs: 600,
        poll: async () => {
          const now = await readAssistPageState(page);
          if (isAssistPageDead(now.phase)) {
            return {
              status: "stop" as const,
              message: assistAdvancedMessage(now),
              reasonCode: "assist-advanced" as const,
            };
          }
          // Drive picker / file dialog mutates body text — only warn on URL leave.
          if (now.url !== before.url) {
            return {
              status: "warn" as const,
              message:
                "URL changed during file assist — stay on the form unless you intend to finish manually",
            };
          }
          const hit = await inspectFileAttachment(page, step.question);
          if (hit.attached) {
            return {
              status: "ready" as const,
              message: hit.filename
                ? `content · upload detected · ${hit.filename} — continuing`
                : `content · upload detected on "${step.question}" — continuing`,
            };
          }
          return { status: "ok" as const };
        },
      },
    },
  );

  const afterPause = await readAssistPageState(page);
  if (isAssistPageDead(afterPause.phase)) {
    throw new ActionError(assistAdvancedMessage(afterPause), {
      reasonCode: "assist-advanced",
    });
  }

  const attached = await inspectFileAttachment(page, step.question);
  if (attached.attached) {
    await persistAssistedFile({
      page,
      step,
      attached,
      resolvedForPersist,
      live,
      runDir: options.runDir,
      onContent: options.onContent,
    });
    return;
  }

  logger.warn(
    `content · skipped · ${step.question} · no upload detected after assist (not counted as assisted)`,
  );
  options.onContent?.({
    question: step.question,
    source: hasSource ? (resolvedForPersist?.source ?? "(none)") : "(none)",
    sourceKind: resolvedForPersist?.sourceKind ?? "local",
    path: "",
    sha256: "",
    mime: "",
    bytes: 0,
    accept: step.accept ?? live,
    status: "skipped",
  });
}

function guessMimeFromName(name?: string): string {
  if (!name) return "";
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (/\.(png)$/.test(lower)) return "image/png";
  if (/\.(jpe?g)$/.test(lower)) return "image/jpeg";
  if (/\.(gif)$/.test(lower)) return "image/gif";
  if (/\.(webp)$/.test(lower)) return "image/webp";
  if (/\.(docx?)$/.test(lower)) return "application/msword";
  if (/\.(xlsx?)$/.test(lower)) return "application/vnd.ms-excel";
  if (/\.(txt)$/.test(lower)) return "text/plain";
  if (/\.(csv)$/.test(lower)) return "text/csv";
  if (/\.(zip)$/.test(lower)) return "application/zip";
  return "";
}

/** Returns SubmitResult only for submit steps. */
export async function runStep(
  page: Page,
  step: Step,
  options: StepRunOptions,
): Promise<SubmitResult | void> {
  logger.debug(formatStepEnterDebug(step));
  try {
    const result = await runStepBody(page, step, options);
    logger.debug(formatStepExitDebug(step, result, "ok"));
    return result;
  } catch (error) {
    logger.debug(formatStepExitDebug(step, undefined, "fail"));
    throw error;
  }
}

async function runStepBody(
  page: Page,
  step: Step,
  options: StepRunOptions,
): Promise<SubmitResult | void> {
  switch (step.action) {
    case "radio":
      await withFillAssist(page, options, step.question, () =>
        selectRadio(page, step.question, step.value),
      );
      return;
    case "checkbox":
      await withFillAssist(page, options, step.question, () =>
        selectCheckboxes(page, step.question, step.values),
      );
      return;
    case "text":
      await withFillAssist(page, options, step.question, () =>
        fillText(page, step.question, step.value),
      );
      return;
    case "select":
      await withFillAssist(page, options, step.question, () =>
        selectDropdown(page, step.question, step.value),
      );
      return;
    case "next":
      await clickNextExpectAdvance(page, options.labels);
      return;
    case "back":
      await clickNamedButton(page, options.labels.back, "back");
      await page.waitForLoadState("domcontentloaded");
      return;
    case "submit":
      return submitAndClassify(page, options);
    case "pause":
      if (!canAssistRun(options)) {
        throw new ActionError(
          assistHeadedRequiredMessage(`pause step`, "pause"),
          { reasonCode: "assist-headed-required" },
        );
      }
      {
        const before = await readAssistPageState(page);
        if (isAssistPageDead(before.phase)) {
          throw new ActionError(assistAdvancedMessage(before), {
            reasonCode: "assist-advanced",
          });
        }
        await waitForHuman(
          step.message ??
            "Paused for a manual step (file upload, tricky field, etc.) — finish it in the browser (worker idle).",
          {
            reason: "pause",
            watch: {
              intervalMs: 700,
              poll: async () => {
                const now = await readAssistPageState(page);
                if (isAssistPageDead(now.phase)) {
                  return {
                    status: "stop" as const,
                    message: assistAdvancedMessage(now),
                    reasonCode: "assist-advanced" as const,
                  };
                }
                if (
                  now.phase === "fillable" &&
                  now.fingerprint !== before.fingerprint
                ) {
                  return {
                    status: "warn" as const,
                    message:
                      "Page changed during pause — press Enter when ready, or stop if you already submitted",
                  };
                }
                return { status: "ok" as const };
              },
            },
          },
        );
        const after = await readAssistPageState(page);
        if (isAssistPageDead(after.phase)) {
          throw new ActionError(assistAdvancedMessage(after), {
            reasonCode: "assist-advanced",
          });
        }
      }
      return;
    case "file":
      await fillFileStep(page, step, options);
      return;
    case "wait":
      await new Promise((resolve) => setTimeout(resolve, step.ms));
      return;
    default: {
      const _exhaustive: never = step;
      void _exhaustive;
      throw new ActionError(`Unknown step action`);
    }
  }
}

/** Action + question (+ safe meta) — never answer values / pools. */
function formatStepEnterDebug(step: Step): string {
  const parts = [`step · enter · action=${step.action}`];
  if ("question" in step && typeof step.question === "string") {
    parts.push(`question="${step.question}"`);
  }
  if (step.action === "wait") parts.push(`ms=${step.ms}`);
  if (step.action === "file" && step.source?.type) {
    parts.push(`source=${step.source.type}`);
  }
  if (step.action === "checkbox") {
    parts.push(`values=${step.values.length}`);
  }
  return parts.join(" · ");
}

function formatStepExitDebug(
  step: Step,
  result: SubmitResult | void,
  status: "ok" | "fail",
): string {
  const parts = [`step · exit · action=${step.action}`, status];
  if (step.action === "submit" && result) {
    parts.push(`outcome=${result.outcome}`);
    if (result.evidence) parts.push(`evidence=${truncateEvidence(result.evidence)}`);
  }
  return parts.join(" · ");
}

function truncateEvidence(evidence: string, max = 72): string {
  const one = evidence.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}
