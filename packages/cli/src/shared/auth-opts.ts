import {
  listAuthProfiles,
  resolveAuthProfileForUse,
} from "@zamdevio/gform-core";
import { pickAuthProfile } from "../commands/auth/pick.js";

export type CliAuthOpts = {
  auth?: boolean;
  profile?: string;
};

/** Resolve storage for init/inspect --auth / --profile (same semantics as run). */
export async function resolveCliInspectAuth(opts: CliAuthOpts): Promise<{
  auth: boolean;
  authProfile?: string;
  storagePath?: string;
} | null> {
  const want = Boolean(opts.auth || opts.profile?.trim());
  if (!want) return null;

  // Touch layout / empty check early for a clearer error before picker
  if (!listAuthProfiles().length && !opts.profile?.trim()) {
    await resolveAuthProfileForUse({ profile: opts.profile?.trim() });
  }

  const resolved = await resolveAuthProfileForUse({
    profile: opts.profile?.trim(),
    whenUnresolved: (list) =>
      pickAuthProfile(list, "Select auth profile"),
  });

  return {
    auth: true,
    authProfile: resolved.profile,
    storagePath: resolved.storagePath,
  };
}
