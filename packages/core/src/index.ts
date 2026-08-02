/** @zamdevio/gform-core — runtime-agnostic Google Forms automation engine. */

export type {
  FormConfig,
  FormOptions,
  Step,
  LookupOptions,
  SubmitOutcomeKind,
  SubmitResult,
  SubmitClassifyOptions,
  WallKind,
  RunStatus,
  RunManifest,
  BatchManifest,
  ArtifactEntry,
  HistoryRecord,
  ResolvedAnswer,
  VariantMode,
  RunOverrides,
  BatchOverrides,
  RunResult,
  BatchResult,
  RunPolicy,
  RunPolicyName,
  StepRunOptions,
  InspectQuestion,
  FormRiskFlags,
  FormInspection,
  BrowserSession,
  LaunchOverrides,
  RuntimeKind,
  CoreContextPlaceholder,
  CliJsonEnvelopePlaceholder,
  RunEmitter,
  RunEvent,
  OperationId,
  RunMessageLevel,
  RunMessageChannel,
  AuthProfileMeta,
  AuthActiveFile,
  AuthProfileInfo,
  AuthVerifyStatus,
  GoogleSessionInfo,
  GoogleSessionVerdict,
  DoctorReport,
  DoctorIssue,
  DoctorIssueLevel,
  DoctorBrowserRow,
  DoctorAuthLiveRow,
  DoctorLastRun,
  CleanPreview,
  HostKind,
  BrowserId,
  BrowserOpenId,
  BrowserCandidate,
  LaunchChannel,
  BrowserDefaultFile,
  BrowserTargetInfo,
  BrowserTargetStatus,
  BrowserProbeResult,
  BrowserSetupAction,
  BrowserSetupPlan,
} from "./types/index.js";

// Config
export {
  loadFormConfig,
  resolveFormPath,
  listResolvableForms,
  listLibraryForms,
  formSearchDirs,
  formsDir,
  listFormFiles,
} from "./config/load.js";
export {
  formConfigSchema,
  formOptionsSchema,
  stepSchema,
} from "./config/schema.js";

// Paths / XDG
export {
  getGformHome,
  ensureGformLayout,
  formsLibraryDir,
  artifactsDir,
  historyFile,
  authDir,
  authProfilesDir,
  authActiveFile,
  authProfileDir,
  authProfileStoragePath,
  browsersDir,
  browsersDefaultFile,
  stampId,
  safeSegment,
} from "./paths/home.js";

// Utils
export {
  GformError,
  ConfigError,
  ActionError,
  SubmitError,
} from "./utils/errors.js";
export {
  logger,
  setDebugEnabled,
  isDebugEnabled,
  setLogSink,
  setHostEmit,
  getHostEmit,
  setActiveOp,
  getActiveOp,
} from "./utils/logger.js";
export { localIso, localStamp } from "./utils/time.js";

// Engine
export { runForm, runFormBatch } from "./engine/run/index.js";
export {
  listPolicies,
  getPolicy,
  mergePolicyWithCli,
  formatPolicyFlags,
} from "./engine/run/index.js";
export { configHasPools, resolveConfigForRun } from "./engine/run/index.js";
export {
  inspectFormUrl,
  formatInspection,
  assertInspectAllowsRun,
  fingerprintConfig,
  initFormFromUrl,
  renderFormYaml,
} from "./engine/inspect/index.js";
export {
  addFormToLibrary,
  renameForm,
  verifyForm,
  deleteLibraryForm,
  deleteAllLibraryForms,
  previewLibraryForms,
  cleanPreview,
  cleanArtifacts,
  cleanHistory,
  cleanAuth,
  extractResolvedAnswers,
  formatAnswersBlock,
  uniqueFieldSignature,
  hasUniqueFieldCollision,
  stepSummary,
} from "./engine/library/index.js";
export {
  findArtifact,
  listArtifactEntries,
  readManifest,
  readBatchManifest,
  readHistory,
  appendHistory,
} from "./engine/artifacts/index.js";
export {
  createAuthProfile,
  verifyAuthProfile,
  launchSession,
  closeSession,
  waitUntilBrowserClosed,
  ensureAuthLayout,
  listAuthProfiles,
  getActiveAuthProfileName,
  resolveAuthStoragePath,
  resolveAuthProfileForUse,
  activateAuthProfile,
  deleteAuthProfile,
  clearAllAuthProfiles,
  findProfileByAccountEmail,
  openSystemBrowser,
  launchChromium,
  probeBrowser,
  inspectGoogleSession,
  classifyNavFailure,
} from "./engine/browser/index.js";
export {
  canAssistHuman,
  waitForHuman,
  wallKindForSubmit,
  softWallAssistMessage,
  hardWallReason,
} from "./engine/submit/index.js";

export {
  detectHost,
  listBrowserCandidates,
  listBrowserTargets,
  parseBrowserOpenId,
  getDefaultBrowserId,
  getDefaultBrowserFile,
  setDefaultBrowserId,
  clearDefaultBrowserId,
  browserOpenLabel,
  getHostArch,
  getBrowserSetupPlan,
  listBrowserSetupPlans,
  CHROME_SETUP_DEB,
  collectDoctorReport,
  resolvePlaywrightVersion,
  probeHomeWritable,
  hostHome,
} from "./system/index.js";

export { GFORM_CORE_API, BROWSER_OPEN_IDS } from "./shared/constants/index.js";
export {
  noopRunEmitter,
  emitRunEvent,
  emitRunMessage,
  nowMs,
} from "./shared/run/index.js";
