/**
 * Short banner / help subtitles — capability only, no flags or option tips.
 * Keys: top-level name or `"parent child"` path.
 */
export const COMMAND_SUBTITLES: Readonly<Record<string, string>> = {
  list: "forms on the search path",
  view: "resolved form config",
  init: "scaffold a form from a public URL",
  add: "install a form into the library",
  rename: "rename a library form",
  edit: "edit form answers and options",
  verify: "validate form configuration",
  inspect: "form metadata and risk flags",
  restore: "restore a form from a run artifact",
  version: "CLI version and update check",
  run: "run a form or browse artifacts",
  "run list": "past runs and batches",
  "run view": "run or batch details",
  "run last": "most recent run or batch",
  "run delete": "remove one run or batch artifact",
  policies: "named run presets",
  auth: "Google session profiles",
  "auth create": "create a signed-in profile",
  "auth activate": "set the active profile",
  "auth list": "saved profiles",
  "auth verify": "check a profile session",
  "auth view": "profile metadata",
  "auth delete": "remove a profile",
  browsers: "launch browsers for this host",
  "browsers list": "discovered launch targets",
  "browsers check": "launch smoke test",
  "browsers default": "preferred launch browser",
  "browsers setup": "install or guide a browser",
  doctor: "host health check",
  clean: "purge generated data",
  "clean artifacts": "remove run artifacts",
  "clean history": "clear run history",
  "clean auth": "remove auth profiles",
  "clean all": "purge artifacts, history, and auth",
  delete: "remove library forms",
};

/** Resolve subtitle for a command path (`run view`) or leaf name (`list`). */
export function commandSubtitle(
  path: string,
  fallback?: string | (() => string | undefined),
): string {
  const hit = COMMAND_SUBTITLES[path];
  if (hit) return hit;
  if (typeof fallback === "function") return fallback() ?? "";
  return fallback ?? "";
}
