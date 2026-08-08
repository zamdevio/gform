/** Google Forms `FB_PUBLIC_LOAD_DATA_` question type codes → stable names. */
export const FORM_QUESTION_TYPES = {
  0: "short_text",
  1: "paragraph",
  2: "multiple_choice",
  3: "dropdown",
  4: "checkboxes",
  5: "linear_scale",
  /** Title & description block — not answerable. */
  6: "title",
  /**
   * Multiple-choice grid (one radio per row).
   * Tick-box grid is the same type code with a per-field flag → `checkbox_grid`.
   */
  7: "grid",
  8: "section",
  9: "date",
  10: "time",
  13: "file_upload",
  /** Star / emoji rating (1–N). */
  18: "rating",
} as const satisfies Record<number, string>;

/**
 * Derived name (not a distinct FB type code): type 7 + multi-select flag on each row.
 * Listed here so docs / typeCounts stay honest.
 */
export const FORM_DERIVED_TYPES = ["checkbox_grid"] as const;

/** Types that are chrome / page structure, not fillable answers. */
export const FORM_NON_ANSWERABLE_TYPES = new Set<string>([
  "title",
  "section",
]);

/**
 * `FBForm[10][6]` collect-email mode:
 * 1 = do not collect · 2 = verified Google email · 3 = responder-typed email
 */
export const COLLECT_EMAIL_MODE = {
  none: 1,
  verified: 2,
  responderInput: 3,
} as const;

/** Form names that collide with `gform run` subcommands / aliases. */
export const RESERVED_FORM_NAMES = [
  "list",
  "ls",
  "view",
  "v",
  "last",
  "delete",
  "rm",
] as const;

export function isReservedFormName(name: string): boolean {
  const bare = name
    .trim()
    .replace(/\.(ya?ml)$/i, "")
    .toLowerCase();
  return (RESERVED_FORM_NAMES as readonly string[]).includes(bare);
}
