/** Outcomes of fetching a Google Form for inspect / init. */
export type FormFetchGate =
  | "ok"
  | "invalid_url"
  | "unavailable"
  | "login_required"
  | "bot_check"
  | "closed"
  | "unparsed";

export type FormFetchMeta = {
  gate: FormFetchGate;
  /** Human reasons (why this gate). */
  reasons: string[];
  httpStatus?: number;
  finalUrl?: string;
  usedAuth: boolean;
  authProfile?: string;
};

export type InspectFormOpts = {
  /** Load a saved Google session (Playwright storageState). */
  auth?: boolean;
  /** Profile name; implies auth when set. */
  authProfile?: string;
  /** Absolute path to storage.json (when CLI already resolved the profile). */
  storagePath?: string;
};
