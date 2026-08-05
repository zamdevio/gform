import { z } from "zod";
import { DEFAULT_LABELS } from "../shared/constants/index.js";

const buttonLabelsSchema = z.object({
  next: z.array(z.string().min(1)).default([...DEFAULT_LABELS.next]),
  back: z.array(z.string().min(1)).default([...DEFAULT_LABELS.back]),
  submit: z.array(z.string().min(1)).default([...DEFAULT_LABELS.submit]),
});

const uniqueOptionsSchema = z
  .object({
    /** history = all past successful runs; batch = this --repeat wave only */
    scope: z.enum(["history", "batch"]).default("history"),
    /** Question titles whose resolved values must not repeat for this form */
    fields: z.array(z.string().min(1)).min(1),
  })
  .optional();

/**
 * YAML may load rating / linear-scale options as numbers (or Yes/No as bools).
 * Form answers are always strings in the engine.
 */
function asFormString(value: unknown): unknown {
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return value;
}

const formString = z.preprocess(asFormString, z.string());
const formStringMin1 = z.preprocess(asFormString, z.string().min(1));

export const formOptionsSchema = z.object({
  /**
   * Form starter for headed launch. Applies only when CLI `--headed` / named
   * `--policy` did not set headed — see resolveBatchOverrides provenance.
   */
  headed: z.boolean().default(false),
  /**
   * Optional form starter for `--repeat`. CLI `-r` / policy win when set.
   */
  repeat: z.number().int().positive().optional(),
  slowMo: z.number().int().nonnegative().default(100),
  timeoutMs: z.number().int().positive().default(30_000),
  /** Force Google Forms UI language via hl= + browser locale (default en). */
  locale: z.string().min(2).default("en-US"),
  /**
   * How to pick from step `pool`s across --repeat runs.
   * rotate = by run index (wrap); random = independent; zip = shared index + equal lengths.
   */
  variantMode: z.enum(["rotate", "random", "zip"]).default("rotate"),
  labels: buttonLabelsSchema.default({
    next: [...DEFAULT_LABELS.next],
    back: [...DEFAULT_LABELS.back],
    submit: [...DEFAULT_LABELS.submit],
  }),
  /**
   * Prefer fine-grained uniqueness for listed questions over whole-payload fingerprint.
   * Always enforced when set (independent of --skip-duplicates / --once).
   */
  unique: uniqueOptionsSchema,
});

const baseStep = z.object({
  note: z.string().optional(),
});

const poolSchema = z.array(formStringMin1).min(1).optional();

export const stepSchema = z.discriminatedUnion("action", [
  baseStep.extend({
    action: z.literal("radio"),
    question: z.string().min(1),
    value: formStringMin1,
    pool: poolSchema,
  }),
  baseStep.extend({
    action: z.literal("checkbox"),
    question: z.string().min(1),
    values: z.array(formStringMin1).min(1),
    pools: z.array(z.array(formStringMin1).min(1)).min(1).optional(),
  }),
  baseStep.extend({
    action: z.literal("text"),
    question: z.string().min(1),
    value: formString,
    pool: poolSchema,
  }),
  baseStep.extend({
    action: z.literal("select"),
    question: z.string().min(1),
    value: formStringMin1,
    pool: poolSchema,
  }),
  baseStep.extend({
    action: z.literal("next"),
  }),
  baseStep.extend({
    action: z.literal("back"),
  }),
  baseStep.extend({
    action: z.literal("submit"),
  }),
  baseStep.extend({
    action: z.literal("pause"),
    /** Shown when waiting for the operator (file pickers, manual fields, etc.). */
    message: z.string().optional(),
  }),
  baseStep
    .extend({
      action: z.literal("file"),
      question: z.string().min(1),
      /**
       * Source descriptor. When set, run auto-applies it (no assist unless apply
       * fails and headed+TTY). Omit for headed assist-only.
       */
      source: z
        .discriminatedUnion("type", [
          z.object({
            type: z.literal("local"),
            path: formStringMin1,
          }),
          z
            .object({
              type: z.literal("gdrive"),
              /** Drive file id (from share link or Forms chip data-id). */
              id: formStringMin1.optional(),
              /** Full Drive/Docs open link — id is parsed when `id` omitted. */
              link: z.string().min(1).optional(),
            })
            .superRefine((v, ctx) => {
              if (!v.id?.trim() && !v.link?.trim()) {
                ctx.addIssue({
                  code: "custom",
                  message: "gdrive source needs id: or link:",
                });
              }
            }),
          z.object({
            type: z.literal("remote"),
            url: z.url(),
          }),
        ])
        .optional(),
      /** Local path pool for variantMode rotate|random|zip → source.type=local. */
      pool: poolSchema,
      /** Remote URL pool (same variant rules) → source.type=remote. */
      urls: z.array(z.url()).min(1).optional(),
      /**
       * Allowed categories / mimes / extensions (e.g. pdf, image, .png).
       * Overrides live Forms categories when set.
       */
      accept: z.array(z.string().min(1)).optional(),
      /**
       * Max download / file size in bytes (remote + gdrive + local gates).
       * Live Forms "Max N MB" is **per file**; form-wide Drive quota is separate.
       */
      maxBytes: z.number().int().positive().optional(),
      /**
       * Max files for this question ("Upload N supported file(s)").
       * gform currently uploads one file per step; kept for inspect/sync fidelity.
       */
      maxFiles: z.number().int().positive().optional(),
      /** Assist message when falling back to human upload. */
      message: z.string().optional(),
    })
    .strict(),
  baseStep.extend({
    action: z.literal("wait"),
    ms: z.number().int().nonnegative().default(1000),
  }),
]);

export const formConfigSchema = z.object({
  name: z.string().min(1),
  url: z.url(),
  description: z.string().optional(),
  tags: z.array(z.string().min(1)).optional(),
  schemaVersion: z.number().int().positive().optional(),
  options: formOptionsSchema.default({
    headed: false,
    slowMo: 100,
    timeoutMs: 30_000,
    locale: "en-US",
    variantMode: "rotate",
    labels: {
      next: [...DEFAULT_LABELS.next],
      back: [...DEFAULT_LABELS.back],
      submit: [...DEFAULT_LABELS.submit],
    },
  }),
  steps: z.array(stepSchema).min(1),
});

export type FormConfig = z.infer<typeof formConfigSchema>;
export type FormOptions = z.infer<typeof formOptionsSchema>;
export type Step = z.infer<typeof stepSchema>;
