export type AuthVerifyStatus = "ok" | "invalid" | "inconclusive" | "never";

export type AuthProfileMeta = {
  name: string;
  createdAt: string;
  updatedAt: string;
  /** Last time verify concluded signed-in (ok). */
  lastVerifiedAt?: string | null;
  /** Last verify attempt (any outcome). */
  lastVerifyAt?: string | null;
  /** Outcome of last verify attempt. */
  lastVerifyStatus?: AuthVerifyStatus | null;
  /** Short detail from last verify. */
  lastVerifyDetail?: string | null;
  /** Google account email when last create/verify could extract it. */
  accountEmail?: string | null;
  /** Optional display label from Google (name). */
  accountLabel?: string | null;
};

export type AuthActiveFile = {
  profile: string;
};

export type AuthProfileInfo = AuthProfileMeta & {
  storagePath: string;
  active: boolean;
};

/** Classification of a Google session probe. */
export type GoogleSessionVerdict = "signed_in" | "signed_out" | "inconclusive";

/** Result of probing whether a browser context is signed into Google. */
export type GoogleSessionInfo = {
  verdict: GoogleSessionVerdict;
  /** True only when verdict === "signed_in". */
  signedIn: boolean;
  email?: string;
  label?: string;
  url: string;
  /** Why signedIn is false / inconclusive, or short ok note. */
  detail: string;
  /** Finer cause when useful. */
  kind?:
    | "ok"
    | "logout"
    | "timeout"
    | "network"
    | "navigation"
    | "no_cookies"
    | "unknown";
};
