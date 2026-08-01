export { listBrowserCandidates } from "./discover.js";
export {
  parseBrowserOpenId,
  getDefaultBrowserId,
  getDefaultBrowserFile,
  setDefaultBrowserId,
  clearDefaultBrowserId,
} from "./preference.js";
export {
  listBrowserTargets,
  bestCandidateById,
  findCandidateForOpenId,
  browserOpenLabel,
  isWslWindowsExe,
} from "./targets.js";
export {
  getHostArch,
  getBrowserSetupPlan,
  listBrowserSetupPlans,
  CHROME_SETUP_DEB,
} from "./setup.js";
