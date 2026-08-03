/**
 * Question targeting helpers for Google Forms fill.
 * Pure split helpers are unit-tested; DOM locators stay async.
 */

/** Init scaffolds grids as `Parent — Row`; split for targeted fill. */
export function splitQuestionTitle(question: string): {
  heading: string;
  rowHint: string | null;
} {
  const sep = " — ";
  const idx = question.indexOf(sep);
  if (idx <= 0) return { heading: question, rowHint: null };
  const heading = question.slice(0, idx).trim();
  const rowHint = question.slice(idx + sep.length).trim();
  if (!heading || !rowHint) return { heading: question, rowHint: null };
  return { heading, rowHint };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
