/**
 * @zamdevio/gform-core — runtime-agnostic Google Forms automation engine.
 * No commander. CLI hosts live in packages/cli.
 */

// Public types (Wave B — prefer importing from here / types/*)
export type {
  FormConfig,
  FormOptions,
  Step,
  LookupOptions,
  SubmitOutcomeKind,
  SubmitResult,
  SubmitClassifyOptions,
  WallKind,
  RunManifest,
  BatchManifest,
  ArtifactEntry,
  HistoryRecord,
  ResolvedAnswer,
  VariantMode,
  RunOverrides,
  BatchOverrides,
  RunResult,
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
  defaultAuthPath,
  authDir,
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
export { logger, setDebugEnabled, isDebugEnabled, setLogSink } from "./utils/logger.js";
export { localIso, localStamp } from "./utils/time.js";

// Engine
export { runForm, runFormBatch } from "./engine/runner.js";
export {
  inspectFormUrl,
  formatInspection,
  assertInspectAllowsRun,
  fingerprintConfig,
} from "./engine/inspect.js";
export { initFormFromUrl, renderFormYaml } from "./engine/init.js";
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
} from "./engine/library.js";
export {
  listPolicies,
  getPolicy,
  mergePolicyWithCli,
  formatPolicyFlags,
} from "./engine/policies.js";
export {
  findArtifact,
  listArtifactEntries,
  readManifest,
  readBatchManifest,
} from "./engine/artifacts.js";
export { readHistory, appendHistory } from "./engine/history.js";
export {
  extractResolvedAnswers,
  formatAnswersBlock,
  uniqueFieldSignature,
  hasUniqueFieldCollision,
  stepSummary,
} from "./engine/answers.js";
export { configHasPools, resolveConfigForRun } from "./engine/variants.js";
export { interactiveGoogleLogin, launchSession, closeSession } from "./engine/browser.js";
export { canAssistHuman, waitForHuman } from "./engine/human.js";
export {
  wallKindForSubmit,
  softWallAssistMessage,
  hardWallReason,
} from "./engine/walls.js";

export { GFORM_CORE_API } from "./shared/constants/index.js";
export { noopRunEmitter, emitRunEvent } from "./shared/run/index.js";
