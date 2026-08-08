import type { FormFetchMeta } from "./fetch.js";

export type { FormFetchGate, FormFetchMeta, InspectFormOpts } from "./fetch.js";

export type InspectFieldRow = {
  entryId: number | null;
  /** Grid row label when FB provides one. */
  label: string | null;
  required: boolean | null;
  options: string[];
  /** Option label → next section/page id when the owner set Go-to-section branching. */
  branches: Record<string, number>;
};

export type InspectQuestion = {
  id: number | null;
  title: string;
  /** Help text under the title (sections, titles, questions). */
  description: string | null;
  type: string;
  typeCode: number;
  entryId: number | null;
  required: boolean | null;
  options: string[];
  /** False for title / section / media chrome. */
  answerable: boolean;
  /**
   * Multi-entry widgets (MC grid, etc.). Empty for single-field questions.
   * Init/fill expand one step per row when present.
   */
  rows: InspectFieldRow[];
  /** Merged option→page branches from the primary field (fill still linear today). */
  branches: Record<string, number>;
  /**
   * For `time` questions: `duration` when FB marks a duration picker; otherwise null.
   * Dedicated duration fill remains a follow-on once we have a live fixture.
   */
  subtype: "duration" | null;
  /**
   * For `file_upload`: owner allow-list categories / types when parse finds them.
   * Empty = unrestricted / unknown (viewform FB often omits; hydrated hint may fill).
   */
  accept: string[];
  /**
   * Max files per question from respondent copy ("Upload 1 supported file").
   * Null when unknown.
   */
  maxFiles: number | null;
  /**
   * Per-file size cap in bytes from "Max 10 MB" on the live question.
   * Form-wide Drive quota (e.g. 1 GB) is separate and not this field.
   * Null when unknown.
   */
  maxBytes: number | null;
  /** Raw respondent constraint line when scraped (jsname=EpCqVb). */
  fileHint: string | null;
};

/**
 * Collect-email mode from `FB form[10][6]`:
 * 1 = none · 2 = verified Google email · 3 = responder-typed email
 */
export type CollectEmailMode = 1 | 2 | 3;

export type FormRiskFlags = {
  hasFileUpload: boolean;
  invisibleCaptchaOnSubmit: boolean | null;
  looksClosed: boolean;
  looksLoginWall: boolean;
  looksAlreadyResponded: boolean;
  /** Google /sorry or "unusual traffic" / reCAPTCHA interstitial. */
  looksBotCheck: boolean;
  fillable: boolean;
  /** Owner collects respondent email (attr + FB mode > 1). */
  collectEmail: boolean;
  collectEmailMode: CollectEmailMode | null;
};

/** Shared parse result — inspect / init / preflight / later view consume this. */
export type FormModel = {
  url: string;
  formId: string | null;
  title: string | null;
  description: string | null;
  items: InspectQuestion[];
  flags: FormRiskFlags;
  notes: string[];
  /** Type codes with no stable name (fixtures owed). */
  unknownTypeCodes: number[];
};

export type FormInspection = {
  url: string;
  formId: string | null;
  title: string | null;
  description: string | null;
  /** Answerable questions only (excludes section + title chrome). */
  questionCount: number;
  /**
   * Pages from type-8 section breaks, **including** an implicit first page when
   * questions appear before the first break (FB often omits a section item for page 1).
   */
  pageCount: number;
  /**
   * Same as `pageCount` for operator UX ("sections" = pages). FB raw break count
   * remains in `typeCounts.section` when present.
   */
  sectionCount: number;
  questions: InspectQuestion[];
  typeCounts: Record<string, number>;
  flags: FormRiskFlags;
  notes: string[];
  unknownTypeCodes: number[];
  /** How the HTML was obtained + gate classification. */
  fetch?: FormFetchMeta;
};

export type ParseFormModelInput = {
  html: string;
  /** Canonical URL recorded on the model (usually request URL with hl=). */
  url: string;
  finalUrl?: string;
};

