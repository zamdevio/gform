import { writeFileSync } from "node:fs";
import { stringify } from "yaml";
import { input, select, number, confirm, checkbox } from "@inquirer/prompts";
import { formConfigSchema, type FormConfig, type FormOptions } from "@zamdevio/gform-core";
import { logger } from "../shared/logger/index.js";
import { loadFormConfig } from "@zamdevio/gform-core";
import {  } from "@zamdevio/gform-core";
import { isPromptCancel } from "./cancel.js";
import { stepsMenu } from "./steps.js";
import { openInEditor } from "./editor.js";

async function editMeta(config: FormConfig): Promise<FormConfig> {
  const name = await input({ message: "Form name", default: config.name });
  const url = await input({ message: "Form URL", default: config.url });
  return { ...config, name, url };
}

async function editOptions(config: FormConfig): Promise<FormConfig> {
  const o = config.options;
  while (true) {
    const choice = await select({
      message: "Options",
      choices: [
        { name: `headed = ${o.headed}`, value: "headed" },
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

    if (choice === "back") return { ...config, options: o };

    if (choice === "headed") {
      o.headed = await confirm({ message: "Headed browser?", default: o.headed });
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
          { name: "rotate", value: "rotate" },
          { name: "random", value: "random" },
        ],
        default: o.variantMode,
      });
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
  }
}

function serializeConfig(config: FormConfig): string {
  // Strip undefined-ish noise; zod defaults stay
  const payload = {
    name: config.name,
    url: config.url,
    options: stripOptions(config.options),
    steps: config.steps,
  };
  return `# Edited with gform edit --ask\n${stringify(payload, {
    lineWidth: 0,
  })}`;
}

function stripOptions(o: FormOptions): Record<string, unknown> {
  const out: Record<string, unknown> = {
    headed: o.headed,
    slowMo: o.slowMo,
    timeoutMs: o.timeoutMs,
    locale: o.locale,
    variantMode: o.variantMode,
  };
  if (o.unique) out.unique = o.unique;
  // keep labels only if non-default-ish — always omit for cleaner YAML (engine defaults apply)
  return out;
}

export async function runAskRepl(filePath: string): Promise<FormConfig> {
  let draft = loadFormConfig(filePath);
  let dirty = false;

  logger.info("Interactive config editor · Esc = back / cancel prompt");

  while (true) {
    try {
      const choice = await select({
        message: dirty ? `Main (${draft.name}) *unsaved*` : `Main (${draft.name})`,
        choices: [
          { name: "Form meta (name, url)", value: "meta" },
          { name: "Options", value: "options" },
          { name: `Steps (${draft.steps.length})`, value: "steps" },
          { name: "Save & validate", value: "save" },
          { name: "Open in $EDITOR", value: "editor" },
          { name: "Quit", value: "quit" },
        ],
      });

      if (choice === "meta") {
        draft = await editMeta(draft);
        dirty = true;
        continue;
      }
      if (choice === "options") {
        draft = await editOptions(draft);
        dirty = true;
        continue;
      }
      if (choice === "steps") {
        draft = { ...draft, steps: await stepsMenu(draft.steps) };
        dirty = true;
        continue;
      }
      if (choice === "save") {
        const parsed = formConfigSchema.safeParse(draft);
        if (!parsed.success) {
          logger.error(
            parsed.error.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("\n"),
          );
          continue;
        }
        draft = parsed.data;
        writeFileSync(filePath, serializeConfig(draft), "utf8");
        draft = loadFormConfig(filePath);
        dirty = false;
        logger.success(`Saved ${filePath}`);
        continue;
      }
      if (choice === "editor") {
        if (dirty) {
          const saveFirst = await confirm({
            message: "Save before opening editor?",
            default: true,
          });
          if (saveFirst) {
            writeFileSync(filePath, serializeConfig(draft), "utf8");
            dirty = false;
          }
        }
        openInEditor(filePath);
        draft = loadFormConfig(filePath);
        dirty = false;
        continue;
      }
      if (choice === "quit") {
        if (dirty) {
          const discard = await confirm({
            message: "Discard unsaved changes?",
            default: false,
          });
          if (!discard) continue;
        }
        return draft;
      }
    } catch (error) {
      if (isPromptCancel(error)) {
        logger.info("Cancelled prompt (Esc).");
        continue;
      }
      throw error;
    }
  }
}
