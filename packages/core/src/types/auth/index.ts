export type AuthProfileMeta = {
  name: string;
  createdAt: string;
  updatedAt: string;
  lastVerifiedAt?: string | null;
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

/** Result of probing whether a browser context is signed into Google. */
export type GoogleSessionInfo = {
  signedIn: boolean;
  email?: string;
  label?: string;
  url: string;
  /** Why signedIn is false, or short ok note. */
  detail: string;
};
