/**
 * @zamdevio/gform-core — runtime-agnostic Google Forms automation engine.
 * No commander. CLI hosts live in packages/cli.
 */

// Config
export {
  loadFormConfig,
  resolveFormPath,
  listResolvableForms,
  listLibraryForms,
  formSearchDirs,
  formsDir,
  listFormFiles,
  type LookupOptions,
} from "./config/load.js";
export {
  formConfigSchema,
  formOptionsSchema,
  stepSchema,
  type FormConfig,
  type FormOptions,
  type Step,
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
  type SubmitResult,
  type SubmitOutcomeKind,
} from "./utils/errors.js";
export { logger, setDebugEnabled, isDebugEnabled, setLogSink } from "./utils/logger.js";
export { localIso, localStamp } from "./utils/time.js";

// Engine
export {
  runForm,
  runFormBatch,
  type RunOverrides,
  type BatchOverrides,
  type RunResult,
} from "./engine/runner.js";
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
  type RunPolicy,
  type RunPolicyName,
} from "./engine/policies.js";
export {
  findArtifact,
  listArtifactEntries,
  readManifest,
  readBatchManifest,
  type RunManifest,
  type BatchManifest,
  type ArtifactEntry,
} from "./engine/artifacts.js";
export { readHistory, appendHistory, type HistoryRecord } from "./engine/history.js";
export {
  extractResolvedAnswers,
  formatAnswersBlock,
  uniqueFieldSignature,
  hasUniqueFieldCollision,
  stepSummary,
  type ResolvedAnswer,
} from "./engine/answers.js";
export { configHasPools, resolveConfigForRun, type VariantMode } from "./engine/variants.js";
export { interactiveGoogleLogin, launchSession, closeSession } from "./engine/browser.js";
export { canAssistHuman, waitForHuman } from "./engine/human.js";
export {
  wallKindForSubmit,
  softWallAssistMessage,
  hardWallReason,
  type WallKind,
} from "./engine/walls.js";

// Wave A skeletons (filled in later waves)
export type {
  ConfigTypesPlaceholder,
  RuntimeKind,
  CoreContextPlaceholder,
  CliJsonEnvelopePlaceholder,
  RunEmitter,
} from "./types/index.js";
export { GFORM_CORE_API } from "./shared/constants/index.js";
export { noopRunEmitter, emitRunEvent } from "./shared/run/index.js";
