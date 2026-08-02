import { ENV_GFORM_NO_UPDATE_CHECK } from "../constants/update.js";

function truthyEnv(v: string | undefined): boolean {
  if (v === undefined) return false;
  const x = v.trim().toLowerCase();
  return x === "1" || x === "true" || x === "yes";
}

/** Skip registry lookup (opt-out or CI — avoids noise in pipelines). */
export function shouldSkipUpdateCheck(): boolean {
  if (truthyEnv(process.env[ENV_GFORM_NO_UPDATE_CHECK])) return true;
  if (truthyEnv(process.env.CI) || truthyEnv(process.env.GITHUB_ACTIONS)) return true;
  return false;
}
