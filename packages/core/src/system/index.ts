export { detectHost, hostHome, wslWindowsUserHome, winPathToWsl } from "./host.js";
export {
  collectDoctorReport,
  resolvePlaywrightVersion,
  probeHomeWritable,
} from "./doctor.js";
export {
  listBrowserCandidates,
  listBrowserTargets,
  parseBrowserOpenId,
  getDefaultBrowserId,
  getDefaultBrowserFile,
  setDefaultBrowserId,
  clearDefaultBrowserId,
  findCandidateForOpenId,
  browserOpenLabel,
  bestCandidateById,
  getHostArch,
  getBrowserSetupPlan,
  listBrowserSetupPlans,
  CHROME_SETUP_DEB,
} from "./browsers/index.js";
