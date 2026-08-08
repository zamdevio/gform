import type { InspectQuestion } from "../../../types/inspect/index.js";

/**
 * 1-based page index for each item.
 * Questions before the first `section` (type 8) are page 1; each section starts the next page.
 * Forms with no sections are a single page.
 */
export function pageNumberByItem(
  items: readonly InspectQuestion[],
): number[] {
  if (items.length === 0) return [];

  const firstSection = items.findIndex((q) => q.type === "section");
  const hasPreamble = firstSection > 0;
  let page = hasPreamble ? 1 : 0;
  const out: number[] = [];

  for (const q of items) {
    if (q.type === "section") {
      page += 1;
    } else if (page === 0) {
      page = 1;
    }
    out.push(page);
  }
  return out;
}

/** How many pages the form has (0 when empty). */
export function formPageCount(items: readonly InspectQuestion[]): number {
  const pages = pageNumberByItem(items);
  if (pages.length === 0) return 0;
  return Math.max(...pages);
}

/**
 * True when page 1 has questions/chrome before the first FB section break.
 * Those forms still have a real first page — count it as section 1 in UX.
 */
export function hasImplicitFirstSection(
  items: readonly InspectQuestion[],
): boolean {
  const firstSection = items.findIndex((q) => q.type === "section");
  return firstSection > 0;
}

/**
 * Logical section/page count for inspect meta (includes implicit page 1).
 * Same as `formPageCount` — kept named for call-site clarity.
 */
export function logicalSectionCount(
  items: readonly InspectQuestion[],
): number {
  return formPageCount(items);
}

/** YAML view: pages = `next` steps + 1 (first page always counts). */
export function pagesFromYamlSteps(
  steps: readonly { action: string }[],
): number {
  if (steps.length === 0) return 0;
  const nexts = steps.filter((s) => s.action === "next").length;
  return nexts + 1;
}
