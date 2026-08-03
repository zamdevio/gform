/** Extras appended to Commander help (Workflows / Examples / Documentation). */

export type CommandHelpExtra = {
  workflows?: string[];
  examples?: string[];
  related?: string[];
  notes?: string[];
  /** Docs site command slug (`run` → `{DOCS_SITE_ORIGIN}/commands/run`). */
  docs?: string;
  /** Docs site page path (`guide` → `{DOCS_SITE_ORIGIN}/guide`). */
  docsPage?: string;
};
