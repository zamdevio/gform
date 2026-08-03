import { writeFileSync } from "node:fs";
import { stringify } from "yaml";
import {
  configHasPools,
  formConfigSchema,
  loadFormConfig,
  stampFormYaml,
  type FormConfig,
  type FormOptions,
} from "@zamdevio/gform-core";
import {
  input,
  select,
  number,
  confirm,
  checkbox,
  setPromptAbortSignal,
} from "../shared/prompt.js";
import { listing } from "../shared/listing/index.js";
import { logger } from "../shared/logger/index.js";
import { linkPath, linkUrl } from "../shared/link/index.js";
import { forceShowCursor, notifyBell } from "../shared/progress/terminal.js";
import { getCliRunOptions } from "../shared/run-options.js";
import { duringPrompt } from "../shared/timer/index.js";
import { isPromptCancel, rethrowEditAbort } from "./cancel.js";
import type { EditAskResult, EditCancelSignal } from "../types/edit/index.js";
import { openInEditor } from "./editor.js";
import { previewChanges } from "./preview.js";
import { stepsMenu } from "./steps.js";

async function editMeta(config: FormConfig): Promise<FormConfig> {
  const name = await input({ message: "Form name", default: config.name });
  const url = await input({ message: "Form URL", default: config.url });
  return { ...config, name, url };
}

async function editOptions(config: FormConfig): Promise<FormConfig> {
  const o = { ...config.options };
  while (true) {
    let choice: string;
    try {
      choice = await select({
        message: "Options",
        choices: [
          { name: `headed = ${o.headed}`, value: "headed" },
          {
            name: `repeat = ${o.repeat ?? "(unset)"}`,
            value: "repeat",
          },
          { name: `slowMo = ${o.slowMo}`, value: "slowMo" },
          { name: `timeoutMs = ${o.timeoutMs}`, value: "timeoutMs" },
          { name: `locale = ${o.locale}`, value: "locale" },
          { name: `variantMode = ${o.variantMode}`, value: "variantMode" },
          {
            name: `unique = ${
              o.unique
                ? `${o.unique.scope}: ${o.unique.fields.length} field(s)`
                : "(none)"
            }`,
            value: "unique",
          },
          { name: "Back", value: "back" },
        ],
      });
    } catch (error) {
      if (isPromptCancel(error)) return { ...config, options: o };
      rethrowEditAbort(error);
    }

    if (choice === "back") return { ...config, options: o };

    try {
      if (choice === "headed") {
        o.headed = await confirm({ message: "Headed browser?", default: o.headed });
      } else if (choice === "repeat") {
        const clear = await confirm({
          message: "Clear form repeat starter (use CLI -r / policy)?",
          default: o.repeat == null,
        });
        if (clear) {
          o.repeat = undefined;
        } else {
          o.repeat =
            (await number({
              message: "repeat starter",
              default: o.repeat ?? 1,
            })) ?? o.repeat;
        }
      } else if (choice === "slowMo") {
        o.slowMo =
          (await number({ message: "slowMo ms", default: o.slowMo })) ?? o.slowMo;
      } else if (choice === "timeoutMs") {
        o.timeoutMs =
          (await number({ message: "timeoutMs", default: o.timeoutMs })) ??
          o.timeoutMs;
      } else if (choice === "locale") {
        o.locale = await input({ message: "locale", default: o.locale });
      } else if (choice === "variantMode") {
        o.variantMode = await select({
          message: "variantMode",
          choices: [
            { name: "rotate (by run index, wrap)", value: "rotate" },
            { name: "random (independent each run)", value: "random" },
            {
              name: "zip (shared index — equal-length persona rows)",
              value: "zip",
            },
          ],
          default: o.variantMode,
        });
        if (o.variantMode === "zip") {
          logger.tip(
            "zip needs equal pool lengths on every pooled field — gform show / verify will check",
          );
        }
      } else if (choice === "unique") {
        const enable = await confirm({
          message: "Enable unique field rules?",
          default: Boolean(o.unique),
        });
        if (!enable) {
          o.unique = undefined;
          continue;
        }
        const scope = await select({
          message: "Unique scope",
          choices: [
            { name: "history (all past successful runs)", value: "history" },
            { name: "batch (this --repeat wave only)", value: "batch" },
          ],
          default: o.unique?.scope ?? "history",
        });
        if (scope === "batch") {
          logger.tip(
            "unique scope=batch only applies inside a --repeat wave — use gform run -r N (or set options.repeat starter)",
          );
        }
        const answerSteps = config.steps.filter(
          (s) =>
            s.action === "text" ||
            s.action === "radio" ||
            s.action === "select" ||
            s.action === "checkbox",
        );
        const fields = await checkbox({
          message: "Questions that must stay unique",
          choices: answerSteps
            .filter((s) => "question" in s)
            .map((s) => {
              const q = "question" in s ? s.question : "";
              return {
                name: q,
                value: q,
                checked: o.unique?.fields.includes(q) ?? false,
              };
            }),
        });
        if (!fields.length) {
          logger.warn("No fields selected — unique disabled.");
          o.unique = undefined;
        } else {
          o.unique = { scope, fields };
        }
      }
    } catch (error) {
      if (isPromptCancel(error)) continue;
      rethrowEditAbort(error);
    }
  }
}

function stripOptions(o: FormOptions): Record<string, unknown> {
  const out: Record<string, unknown> = {
    headed: o.headed,
    slowMo: o.slowMo,
    timeoutMs: o.timeoutMs,
    locale: o.locale,
    variantMode: o.variantMode,
  };
  if (o.repeat != null) out.repeat = o.repeat;
  if (o.unique) out.unique = o.unique;
  return out;
}

function serializeConfig(config: FormConfig): string {
  const payload = {
    name: config.name,
    url: config.url,
    options: stripOptions(config.options),
    steps: config.steps,
  };
  return stampFormYaml(
    stringify(payload, {
      lineWidth: 0,
    }),
  );
}

/** Stable fingerprint — dirty iff this differs from the last load/save baseline. */
function configFingerprint(config: FormConfig): string {
  return JSON.stringify({
    name: config.name,
    url: config.url,
    options: stripOptions(config.options),
    steps: config.steps,
  });
}

function mainPromptMessage(
  draft: FormConfig,
  dirty: boolean,
  savedThisSession: boolean,
): string {
  const meta = `${draft.steps.length} steps · ${draft.options.variantMode}`;
  if (dirty) return `* Main (${draft.name}) · ${meta}`;
  if (savedThisSession) return `✓ Main (${draft.name}) · ${meta}`;
  return `Main (${draft.name}) · ${meta}`;
}

function printEditIntro(filePath: string, config: FormConfig): void {
  const run = getCliRunOptions();
  const unique = config.options.unique;
  listing.meta(
    {
      form: config.name,
      path: linkPath(filePath),
      url: linkUrl(config.url),
      steps: String(config.steps.length),
      pools: configHasPools(config) ? "yes" : "no",
      variant: config.options.variantMode,
      headed: config.options.headed ? "yes" : "no",
      repeat:
        config.options.repeat != null ? String(config.options.repeat) : "(unset)",
      unique: unique?.fields?.length
        ? `${unique.scope} · ${unique.fields.join(", ")}`
        : "(none)",
    },
    run,
  );
  listing.blank(run);
  logger.info("Esc = back · Ctrl+C / Ctrl+Z cancel session");
}

export async function runAskRepl(filePath: string): Promise<EditAskResult> {
  let draft = loadFormConfig(filePath);
  let baseline = structuredClone(draft);
  let baselineFp = configFingerprint(baseline);
  let saved = false;
  let discardedDirty = false;
  let preferredSignal: EditCancelSignal | undefined;

  const ac = new AbortController();
  setPromptAbortSignal(ac.signal);

  const onTstp = (): void => {
    preferredSignal = "SIGTSTP";
    forceShowCursor();
    ac.abort();
  };
  process.on("SIGTSTP", onTstp);

  printEditIntro(filePath, draft);

  try {
    while (true) {
      const dirty = configFingerprint(draft) !== baselineFp;

      const choices: Array<{ name: string; value: string }> = [];
      if (dirty) {
        choices.push(
          { name: "Preview changes", value: "preview" },
          { name: "Save", value: "save" },
        );
      }
      choices.push(
        { name: "Form meta (name, url)", value: "meta" },
        { name: "Options", value: "options" },
        { name: `Steps (${draft.steps.length})`, value: "steps" },
        { name: "Open in $EDITOR", value: "editor" },
        { name: "Quit", value: "quit" },
      );

      let choice: string;
      try {
        choice = await select({
          message: mainPromptMessage(draft, dirty, saved),
          choices,
        });
      } catch (error) {
        if (isPromptCancel(error)) {
          notifyBell();
          continue;
        }
        rethrowEditAbort(error, preferredSignal);
      }

      try {
        if (choice === "preview") {
          await previewChanges(baseline, draft);
          continue;
        }
        if (choice === "meta") {
          draft = await editMeta(draft);
          continue;
        }
        if (choice === "options") {
          draft = await editOptions(draft);
          continue;
        }
        if (choice === "steps") {
          draft = { ...draft, steps: await stepsMenu(draft.steps) };
          continue;
        }
        if (choice === "save") {
          const parsed = formConfigSchema.safeParse(draft);
          if (!parsed.success) {
            logger.err(
              parsed.error.issues
                .map((i) => `${i.path.join(".")}: ${i.message}`)
                .join("\n"),
            );
            notifyBell();
            continue;
          }
          draft = parsed.data;
          writeFileSync(filePath, serializeConfig(draft), "utf8");
          draft = loadFormConfig(filePath);
          baseline = structuredClone(draft);
          baselineFp = configFingerprint(baseline);
          saved = true;
          // Main flips to ✓; quit receipt logs the write
          continue;
        }
        if (choice === "editor") {
          if (configFingerprint(draft) !== baselineFp) {
            const saveFirst = await confirm({
              message: "Save before opening editor?",
              default: true,
            });
            if (saveFirst) {
              const parsed = formConfigSchema.safeParse(draft);
              if (!parsed.success) {
                logger.err(
                  parsed.error.issues
                    .map((i) => `${i.path.join(".")}: ${i.message}`)
                    .join("\n"),
                );
                notifyBell();
                continue;
              }
              draft = parsed.data;
              writeFileSync(filePath, serializeConfig(draft), "utf8");
              saved = true;
            }
          }
          await duringPrompt(async () => {
            openInEditor(filePath);
          });
          draft = loadFormConfig(filePath);
          baseline = structuredClone(draft);
          baselineFp = configFingerprint(baseline);
          continue;
        }
        if (choice === "quit") {
          if (configFingerprint(draft) !== baselineFp) {
            const discard = await confirm({
              message: "Discard unsaved changes?",
              default: false,
            });
            if (!discard) continue;
            discardedDirty = true;
            logger.warn("Quit — unsaved changes discarded");
          } else if (saved) {
            logger.info(
              `Saved · ${draft.name} · ${draft.steps.length} steps`,
            );
          } else {
            logger.info("No changes written");
          }
          return {
            path: filePath,
            name: draft.name,
            saved,
            discardedDirty,
            stepCount: draft.steps.length,
          };
        }
      } catch (error) {
        if (isPromptCancel(error)) continue;
        rethrowEditAbort(error, preferredSignal);
      }
    }
  } finally {
    process.off("SIGTSTP", onTstp);
    setPromptAbortSignal(undefined);
    forceShowCursor();
  }
}
