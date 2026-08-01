export type AuthProfileMeta = {
  name: string;
  createdAt: string;
  updatedAt: string;
  lastVerifiedAt?: string | null;
};

export type AuthActiveFile = {
  profile: string;
};

export type AuthProfileInfo = AuthProfileMeta & {
  storagePath: string;
  active: boolean;
};
