export type InspectQuestion = {
  id: number | null;
  title: string;
  type: string;
  typeCode: number;
  entryId: number | null;
  required: boolean | null;
  options: string[];
};

export type FormRiskFlags = {
  hasFileUpload: boolean;
  invisibleCaptchaOnSubmit: boolean | null;
  looksClosed: boolean;
  looksLoginWall: boolean;
  looksAlreadyResponded: boolean;
  /** Google /sorry or "unusual traffic" / reCAPTCHA interstitial. */
  looksBotCheck: boolean;
  fillable: boolean;
};

export type FormInspection = {
  url: string;
  formId: string | null;
  title: string | null;
  description: string | null;
  questionCount: number;
  questions: InspectQuestion[];
  typeCounts: Record<string, number>;
  flags: FormRiskFlags;
  notes: string[];
};
