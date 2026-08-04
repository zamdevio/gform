/**
 * Attach a local file to a Google Forms file-upload question.
 * Forms "Add File" opens the Drive picker iframe (not always a native
 * filechooser) — we setInputFiles on the picker frame input when present.
 */

import type { Page, Locator, Frame } from "playwright";
import { logger } from "../../utils/logger.js";

async function trySetOnLocator(
  input: Locator,
  absolutePath: string,
): Promise<boolean> {
  const n = await input.count().catch(() => 0);
  if (n === 0) return false;
  try {
    await input.first().setInputFiles(absolutePath);
    return true;
  } catch {
    return false;
  }
}

async function waitForSelectedChip(
  page: Page,
  block: Locator,
  timeoutMs: number,
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const attached = await block.evaluate((root) => {
      const list = root.querySelector('[role="list"][aria-label="Selected files"]');
      if (list?.querySelector('[role="listitem"]')) return true;
      if (root.querySelector('[jsname="XPtOyb"][data-id]')) return true;
      if (root.querySelector('[aria-label="Remove file"]')) return true;
      return false;
    }).catch(() => false);
    if (attached) return true;
    await page.waitForTimeout(200);
  }
  return false;
}

async function findAddFileControl(block: Locator): Promise<Locator | null> {
  const labeled = block.locator(
    '[aria-label="Add File"], [aria-label="Add file"]',
  );
  const labeledCount = await labeled.count();
  for (let i = 0; i < labeledCount; i += 1) {
    const el = labeled.nth(i);
    if (await el.isVisible().catch(() => false)) return el;
  }

  const byRole = block.getByRole("button", { name: /^add file$/i });
  const roleCount = await byRole.count();
  for (let i = 0; i < roleCount; i += 1) {
    const el = byRole.nth(i);
    if (await el.isVisible().catch(() => false)) return el;
  }

  const byText = block.locator('[role="button"]').filter({ hasText: /^add file$/i });
  if ((await byText.count()) > 0) {
    for (let i = 0; i < (await byText.count()); i += 1) {
      const el = byText.nth(i);
      if (await el.isVisible().catch(() => false)) return el;
    }
  }

  // Last resort: hidden duplicate (Forms sometimes keeps display:none clones)
  if (labeledCount > 0) return labeled.first();
  if (roleCount > 0) return byRole.first();
  return null;
}

function pickerFrames(page: Page): Frame[] {
  return page.frames().filter((f) => {
    const u = f.url();
    return /picker|docs\.google\.com\/picker|drive\.google\.com.*picker/i.test(u);
  });
}

async function trySetInFrames(
  page: Page,
  absolutePath: string,
): Promise<boolean> {
  const frames = [...pickerFrames(page), ...page.frames()];
  const seen = new Set<Frame>();
  for (const frame of frames) {
    if (seen.has(frame)) continue;
    seen.add(frame);
    const input = frame.locator('input[type="file"]');
    if (await trySetOnLocator(input, absolutePath)) return true;
  }
  return false;
}

/**
 * Best-effort auto attach. Succeeds only when Forms shows a Selected-files chip.
 */
export async function attachFileToFormsQuestion(
  page: Page,
  block: Locator,
  absolutePath: string,
): Promise<{ ok: boolean; via?: string }> {
  const confirm = async (via: string): Promise<{ ok: boolean; via?: string }> => {
    if (await waitForSelectedChip(page, block, 20000)) {
      return { ok: true, via };
    }
    logger.debug(`content · attach · ${via} set but no Selected-files chip yet`);
    return { ok: false };
  };

  // Already attached (draft restore / prior assist) — nothing to click
  if (await waitForSelectedChip(page, block, 400)) {
    logger.notice(
      "content · decide · Selected-files chip already present — treating as attached",
      { contentDecide: "already-attached" },
    );
    return { ok: true, via: "already-attached" };
  }

  // 1) Direct input in question (often display:none but settable)
  if (await trySetOnLocator(block.locator('input[type="file"]'), absolutePath)) {
    const hit = await confirm("input");
    if (hit.ok) return hit;
  }

  // 2) Click Add File → Drive picker iframe (usual path) and/or filechooser
  const add = await findAddFileControl(block);
  if (!add) {
    const addCount = await block.locator('[aria-label="Add File"], [role="button"]').count();
    logger.debug(
      `content · attach · no Add File control in question block (buttons≈${addCount})`,
    );
    return { ok: false };
  }

  logger.notice(
    "content · decide · opening Add File (Drive picker / filechooser)…",
    { contentDecide: "add-file" },
  );

  const chooserPromise = page
    .waitForEvent("filechooser", { timeout: 2500 })
    .then((chooser) => chooser)
    .catch(() => null);

  await add.scrollIntoViewIfNeeded().catch(() => undefined);
  try {
    await add.click({ timeout: 5000 });
  } catch {
    try {
      await add.click({ timeout: 3000, force: true });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.debug(`content · attach · Add File click failed: ${msg}`);
      return { ok: false };
    }
  }

  const chooser = await chooserPromise;
  if (chooser) {
    try {
      await chooser.setFiles(absolutePath);
      const hit = await confirm("filechooser");
      if (hit.ok) return hit;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      logger.debug(`content · attach · filechooser setFiles failed: ${msg}`);
    }
  }

  // Wait for picker iframe + file input (Google Forms standard path)
  const deadline = Date.now() + 15000;
  let triedUploadTab = false;
  while (Date.now() < deadline) {
    if (await trySetInFrames(page, absolutePath)) {
      const hit = await confirm("picker-input");
      if (hit.ok) return hit;
    }

    // Prefer Upload tab inside picker if present
    for (const frame of pickerFrames(page)) {
      const uploadTab = frame
        .getByRole("tab", { name: /upload/i })
        .or(frame.getByText(/^Upload$/i))
        .first();
      if (
        !triedUploadTab &&
        (await uploadTab.count()) > 0 &&
        (await uploadTab.isVisible().catch(() => false))
      ) {
        triedUploadTab = true;
        await uploadTab.click().catch(() => undefined);
        await page.waitForTimeout(300);
        if (await trySetOnLocator(frame.locator('input[type="file"]'), absolutePath)) {
          const hit = await confirm("picker-upload");
          if (hit.ok) return hit;
        }
      }
    }

    // Chip may land without us seeing the input succeed
    if (await waitForSelectedChip(page, block, 300)) {
      return { ok: true, via: "picker-chip" };
    }

    await page.waitForTimeout(250);
  }

  return { ok: false };
}
