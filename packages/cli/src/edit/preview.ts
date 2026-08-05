import {
  formConfigSchema,
  type FormConfig,
  type FormOptions,
  type Step,
} from "@zamdevio/gform-core";
import { confirm } from "../shared/prompt.js";
import { reclaimStdoutLines } from "../shared/progress/cursor.js";
import { style } from "../shared/style.js";
import { isPromptCancel, rethrowEditAbort } from "./cancel.js";

const PREVIEW_MAX_LINES = 14;
const VALUE_MAX = 52;

function truncate(s: string, max = VALUE_MAX): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(0, max - 1))}…`;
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

function formatOptValue(v: unknown): string {
  if (v == null) return "(unset)";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "number" || typeof v === "string") return String(v);
  if (typeof v === "object" && v !== null && "scope" in v && "fields" in v) {
    const u = v as { scope: string; fields: string[] };
    return `${u.scope} · ${u.fields.join(", ")}`;
  }
  return truncate(JSON.stringify(v), 40);
}

function stepHeading(step: Step): string {
  if ("question" in step && typeof step.question === "string") {
    return `${step.action} · ${step.question}`;
  }
  if (step.action === "wait") return `wait ${step.ms}ms`;
  if (step.action === "pause") {
    return step.message ? `pause · ${step.message}` : "pause";
  }
  return step.action;
}

function stepAnswer(step: Step): string | undefined {
  if (step.action === "file") {
    const src =
      step.source?.type === "local"
        ? truncate(step.source.path)
        : step.source?.type === "remote"
          ? truncate(step.source.url)
          : step.source?.type === "gdrive"
            ? truncate(
                step.source.id
                  ? `gdrive:${step.source.id}`
                  : step.source.link ?? "gdrive",
              )
            : "(assist)";
    const gates = [
      step.accept?.length ? `accept=${step.accept.join(",")}` : null,
      step.maxFiles != null ? `files≤${step.maxFiles}` : null,
      step.maxBytes != null ? `≤${step.maxBytes}B` : null,
    ].filter(Boolean);
    return gates.length ? `${src} · ${gates.join(" · ")}` : src;
  }
  if ("value" in step) return truncate(String(step.value));
  if ("values" in step) return truncate(`[${step.values.join(", ")}]`);
  return undefined;
}

function poolFingerprint(step: Step): string {
  if ("pool" in step) return JSON.stringify(step.pool ?? null);
  if ("pools" in step) return JSON.stringify(step.pools ?? null);
  return "";
}

function poolSize(step: Step): number {
  if ("pool" in step) return step.pool?.length ?? 0;
  if ("pools" in step) return step.pools?.length ?? 0;
  return 0;
}

function formatStepDiff(
  index: number,
  before: Step | undefined,
  after: Step | undefined,
): string[] {
  const n = index + 1;
  if (!before && after) {
    const answer = stepAnswer(after);
    const lines = [`+ step ${n}  ${stepHeading(after)}`];
    if (answer) lines.push(`          ${answer}`);
    const size = poolSize(after);
    if (size) lines.push(`          pool ${size}`);
    return lines;
  }
  if (before && !after) {
    return [`− step ${n}  ${stepHeading(before)}`];
  }
  if (!before || !after) return [];
  if (JSON.stringify(before) === JSON.stringify(after)) return [];

  if (before.action === "wait" && after.action === "wait") {
    if (before.ms !== after.ms) {
      return [`  step ${n}  wait ${before.ms}ms → ${after.ms}ms`];
    }
  }

  const sameHeading = stepHeading(before) === stepHeading(after);
  const lines = [
    sameHeading
      ? `  step ${n}  ${stepHeading(after)}`
      : `  step ${n}  ${stepHeading(before)} → ${stepHeading(after)}`,
  ];

  const va = stepAnswer(before);
  const vb = stepAnswer(after);
  if (va !== vb) {
    lines.push(`          ${va ?? "—"} → ${vb ?? "—"}`);
  }

  if (poolFingerprint(before) !== poolFingerprint(after)) {
    const a = poolSize(before);
    const b = poolSize(after);
    lines.push(
      a === b ? `          pool content changed (${a})` : `          pool ${a} → ${b}`,
    );
  }

  // Other structural tweaks (note, etc.) with no answer/pool delta
  if (lines.length === 1) {
    lines.push(`          (updated)`);
  }
  return lines;
}

/** Human-readable dirty diff lines (no schema header). */
function collectChangeLines(
  before: FormConfig,
  after: FormConfig,
): string[] {
  const lines: string[] = [];

  if (before.name !== after.name) {
    lines.push(`  name   ${before.name} → ${after.name}`);
  }
  if (before.url !== after.url) {
    lines.push(`  url    changed`);
  }

  const bo = stripOptions(before.options);
  const ao = stripOptions(after.options);
  for (const key of new Set([...Object.keys(bo), ...Object.keys(ao)]).values()) {
    const bv = bo[key];
    const av = ao[key];
    if (JSON.stringify(bv ?? null) === JSON.stringify(av ?? null)) continue;
    lines.push(
      `  opt    ${key}: ${formatOptValue(bv)} → ${formatOptValue(av)}`,
    );
  }

  const max = Math.max(before.steps.length, after.steps.length);
  const stepLines: string[] = [];
  for (let i = 0; i < max; i += 1) {
    stepLines.push(...formatStepDiff(i, before.steps[i], after.steps[i]));
  }
  if (before.steps.length !== after.steps.length) {
    lines.push(`  steps  ${before.steps.length} → ${after.steps.length}`);
  }
  lines.push(...stepLines);

  return lines;
}

/** Compact preview with schema status; reclaim printed rows after dismiss. */
export async function previewChanges(
  baseline: FormConfig,
  draft: FormConfig,
): Promise<void> {
  const parsed = formConfigSchema.safeParse(draft);
  const status = parsed.success
    ? style.ok("schema ok")
    : style.err("schema invalid");

  const body: string[] = [];
  const changes = collectChangeLines(baseline, draft);
  if (changes.length) {
    body.push(...changes);
  } else {
    body.push(`  ${style.dim("(fingerprint dirty — no field-level diff)")}`);
  }

  if (!parsed.success) {
    for (const issue of parsed.error.issues.slice(0, 4)) {
      const path = issue.path.length ? issue.path.join(".") : "(root)";
      body.push(`  ${style.err("!")} ${path}: ${issue.message}`);
    }
    if (parsed.error.issues.length > 4) {
      body.push(
        `  ${style.dim(`… +${parsed.error.issues.length - 4} more issue(s)`)}`,
      );
    }
  }

  let paintedBody = body;
  let omitted = 0;
  if (body.length > PREVIEW_MAX_LINES) {
    omitted = body.length - PREVIEW_MAX_LINES;
    paintedBody = body.slice(0, PREVIEW_MAX_LINES);
    paintedBody.push(`  ${style.dim(`… +${omitted} more`)}`);
  }

  console.log(`Changes · ${status}`);
  for (const line of paintedBody) {
    console.log(line);
  }
  const painted = 1 + paintedBody.length;

  try {
    await confirm({ message: "Back to main", default: true });
  } catch (error) {
    if (!isPromptCancel(error)) rethrowEditAbort(error);
  }
  reclaimStdoutLines(painted);
}
