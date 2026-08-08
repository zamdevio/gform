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

/**
 * Parse `HH:MM` / `H:MM` / `HH:MM:SS` for Google Forms time widgets
 * (separate Hour + Minute fields, not input[type=time]).
 */
export function parseClockValue(raw: string): {
  hour: string;
  minute: string;
} | null {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h > 23 || min > 59) {
    return null;
  }
  return {
    hour: String(h).padStart(2, "0"),
    minute: String(min).padStart(2, "0"),
  };
}

/**
 * Prefer locale-friendly date for Forms date pickers when given ISO `YYYY-MM-DD`.
 * en-US Forms UI typically wants `MM/DD/YYYY`.
 */
export function normalizeDateValue(raw: string, locale = "en-US"): string {
  const iso = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return raw.trim();
  const [, y, mo, d] = iso;
  if (locale.toLowerCase().startsWith("en-us") || locale === "en") {
    return `${mo}/${d}/${y}`;
  }
  return raw.trim();
}
