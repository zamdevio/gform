/**
 * Safe live-form → YAML sync for `gform verify --check`.
 * Widens file accept (never narrows); appends stubs for new questions;
 * never overwrites answers.
 */
import type { FormConfig, Step } from "./schema.js";
import type {
  CheckSyncChange,
  CheckSyncDiff,
  CheckSyncResult,
} from "../types/config/index.js";
import type {
  FormInspection,
  InspectQuestion,
} from "../types/inspect/index.js";
import { writeFileSync } from "node:fs";
import { stringify } from "yaml";
import { stampFormYaml } from "./header.js";

function normTitle(title: string): string {
  return title.trim();
}

function sameStringSet(a: string[] | undefined, b: string[]): boolean {
  const left = new Set((a ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean));
  const right = new Set(b.map((s) => s.trim().toLowerCase()).filter(Boolean));
  if (left.size !== right.size) return false;
  for (const t of left) if (!right.has(t)) return false;
  return true;
}

/** Union YAML + live; preserve YAML order, append new live tokens. Never drop YAML tokens. */
function widenAccept(yaml: string[], live: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of [...yaml, ...live]) {
    const key = t.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(t.trim());
  }
  return out;
}

function yamlQuestionTitles(config: FormConfig): Set<string> {
  const out = new Set<string>();
  for (const step of config.steps) {
    if ("question" in step && typeof step.question === "string") {
      out.add(normTitle(step.question));
    }
  }
  return out;
}

function defaultTextValue(question: string): string {
  const q = question.toLowerCase();
  if (q.includes("email")) return "you@example.com";
  if (q.includes("phone")) return "+1 555 0100";
  if (q.includes("name")) return "Alex Example";
  return `TODO: answer for ${question}`;
}

/** Build a placeholder step for a live question missing from YAML. */
export function stubStepFromQuestion(q: InspectQuestion): Step | Step[] {
  const question = normTitle(q.title) || "(untitled)";

  if (q.type === "file_upload") {
    const step: Extract<Step, { action: "file" }> = {
      action: "file",
      question,
      ...(q.accept.length ? { accept: [...q.accept] } : {}),
      ...(q.maxBytes != null ? { maxBytes: q.maxBytes } : {}),
      ...(q.maxFiles != null ? { maxFiles: q.maxFiles } : {}),
    };
    return step;
  }

  if ((q.type === "grid" || q.type === "checkbox_grid") && q.rows.length > 0) {
    return q.rows.map((row, i) => {
      const label = row.label?.trim() || `Row ${i + 1}`;
      const options = row.options.length ? row.options : q.options.length ? q.options : ["TODO"];
      if (q.type === "checkbox_grid") {
        return {
          action: "checkbox" as const,
          question: `${q.title} — ${label}`,
          values: [options[0]!],
        };
      }
      return {
        action: "radio" as const,
        question: `${q.title} — ${label}`,
        value: options[0]!,
        ...(options.length > 1 ? { pool: options } : {}),
      };
    });
  }

  if (q.type === "dropdown") {
    const options = q.options.length ? q.options : ["TODO"];
    return {
      action: "select",
      question,
      value: options[0]!,
      ...(options.length > 1 ? { pool: options } : {}),
    };
  }

  if (
    q.type === "multiple_choice" ||
    q.type === "linear_scale" ||
    q.type === "rating"
  ) {
    const options = q.options.length ? q.options : ["TODO"];
    return {
      action: "radio",
      question,
      value: options[0]!,
      ...(options.length > 1 ? { pool: options } : {}),
    };
  }

  if (q.type === "checkboxes") {
    const options = q.options.length ? q.options : ["TODO"];
    return {
      action: "checkbox",
      question,
      values: [options[0]!],
    };
  }

  if (q.type === "date") {
    return { action: "text", question, value: "01/15/2026" };
  }
  if (q.type === "time") {
    return { action: "text", question, value: "09:30" };
  }

  return {
    action: "text",
    question,
    value: defaultTextValue(question),
  };
}

/**
 * Diff local form config against a live inspection.
 * Safe: accept updates + new stubs only; orphans are warnings.
 */
export function diffFormAgainstInspection(
  config: FormConfig,
  inspection: FormInspection,
): CheckSyncDiff {
  const changes: CheckSyncChange[] = [];
  const yamlTitles = yamlQuestionTitles(config);
  const liveAnswerable = inspection.questions.filter(
    (q) =>
      q.answerable !== false &&
      q.type !== "section" &&
      q.type !== "title",
  );

  const liveTitles = new Set(
    liveAnswerable.map((q) => normTitle(q.title)).filter(Boolean),
  );

  // File accept sync — widen only. Viewform FB often omits type checkboxes;
  // a partial/false live list must never narrow a richer YAML accept.
  for (const step of config.steps) {
    if (step.action !== "file") continue;
    const live = liveAnswerable.find(
      (q) =>
        q.type === "file_upload" &&
        normTitle(q.title) === normTitle(step.question),
    );
    if (!live) continue;

    if (live.accept.length) {
      const from = step.accept ? [...step.accept] : [];
      const widened = widenAccept(from, live.accept);
      if (!sameStringSet(from, widened)) {
        changes.push({
          kind: "accept",
          question: step.question,
          from,
          to: widened,
        });
      }
    }

    // Fill missing size / count from live hint — never overwrite a tighter YAML gate.
    if (live.maxBytes != null && step.maxBytes == null) {
      changes.push({
        kind: "maxBytes",
        question: step.question,
        from: undefined,
        to: live.maxBytes,
      });
    }
    if (live.maxFiles != null && step.maxFiles == null) {
      changes.push({
        kind: "maxFiles",
        question: step.question,
        from: undefined,
        to: live.maxFiles,
      });
    }
  }

  // New live questions → stubs
  for (const q of liveAnswerable) {
    const title = normTitle(q.title);
    if (!title) continue;
    if ((q.type === "grid" || q.type === "checkbox_grid") && q.rows.length > 0) {
      // Grid expands to row titles; treat as missing if none of the rows exist
      const anyRow = q.rows.some((row, i) => {
        const label = row.label?.trim() || `Row ${i + 1}`;
        return yamlTitles.has(`${q.title} — ${label}`);
      });
      if (anyRow || yamlTitles.has(title)) continue;
    } else if (yamlTitles.has(title)) {
      continue;
    }
    const stubs = stubStepFromQuestion(q);
    const list = Array.isArray(stubs) ? stubs : [stubs];
    for (const step of list) {
      const qTitle =
        "question" in step && typeof step.question === "string"
          ? step.question
          : title;
      changes.push({ kind: "add-step", question: qTitle, step });
    }
  }

  // Orphan YAML answer steps (warn only)
  for (const step of config.steps) {
    if (!("question" in step) || typeof step.question !== "string") continue;
    const title = normTitle(step.question);
    if (liveTitles.has(title)) continue;
    // Grid rows: `Title — Row` may not be in liveTitles as exact title
    if (
      [...liveTitles].some(
        (t) => title.startsWith(`${t} — `) || title.startsWith(`${t} - `),
      )
    ) {
      continue;
    }
    // Heuristic: if any live grid parent matches prefix, skip
    const gridParent = liveAnswerable.find(
      (q) =>
        (q.type === "grid" || q.type === "checkbox_grid") &&
        title.startsWith(`${normTitle(q.title)} — `),
    );
    if (gridParent) continue;

    changes.push({
      kind: "orphan-step",
      question: step.question,
      action: step.action,
    });
  }

  const hasWrites = changes.some(
    (c) =>
      c.kind === "accept" ||
      c.kind === "maxBytes" ||
      c.kind === "maxFiles" ||
      c.kind === "add-step",
  );
  return { changes, hasWrites };
}

/** Apply accept + add-step changes; leave orphans as warnings only. */
export function applyCheckSyncPatch(
  config: FormConfig,
  diff: CheckSyncDiff,
): FormConfig {
  const acceptByQuestion = new Map<string, string[]>();
  const maxBytesByQuestion = new Map<string, number>();
  const maxFilesByQuestion = new Map<string, number>();
  const toAdd: Step[] = [];
  for (const c of diff.changes) {
    if (c.kind === "accept") {
      acceptByQuestion.set(normTitle(c.question), [...c.to]);
    } else if (c.kind === "maxBytes") {
      maxBytesByQuestion.set(normTitle(c.question), c.to);
    } else if (c.kind === "maxFiles") {
      maxFilesByQuestion.set(normTitle(c.question), c.to);
    } else if (c.kind === "add-step") {
      toAdd.push(c.step);
    }
  }

  const steps = config.steps.map((step) => {
    if (step.action !== "file") return step;
    const key = normTitle(step.question);
    const nextAccept = acceptByQuestion.get(key);
    const nextMaxBytes = maxBytesByQuestion.get(key);
    const nextMaxFiles = maxFilesByQuestion.get(key);
    if (!nextAccept && nextMaxBytes == null && nextMaxFiles == null) return step;
    return {
      ...step,
      ...(nextAccept ? { accept: nextAccept } : {}),
      ...(nextMaxBytes != null ? { maxBytes: nextMaxBytes } : {}),
      ...(nextMaxFiles != null ? { maxFiles: nextMaxFiles } : {}),
    };
  });

  if (toAdd.length) {
    let submitIdx = -1;
    for (let i = steps.length - 1; i >= 0; i -= 1) {
      if (steps[i]!.action === "submit") {
        submitIdx = i;
        break;
      }
    }
    if (submitIdx >= 0) {
      steps.splice(submitIdx, 0, ...toAdd);
    } else {
      steps.push(...toAdd);
    }
  }

  return {
    ...config,
    steps,
  };
}

export function serializeFormConfig(config: FormConfig): string {
  const payload = {
    name: config.name,
    url: config.url,
    options: {
      headed: config.options.headed,
      ...(config.options.repeat != null ? { repeat: config.options.repeat } : {}),
      slowMo: config.options.slowMo,
      timeoutMs: config.options.timeoutMs,
      locale: config.options.locale,
      variantMode: config.options.variantMode,
      ...(config.options.unique ? { unique: config.options.unique } : {}),
    },
    steps: config.steps,
  };
  return stampFormYaml(
    stringify(payload, {
      lineWidth: 0,
    }),
  );
}

export function buildCheckSyncResult(opts: {
  path: string;
  config: FormConfig;
  inspection: FormInspection;
}): CheckSyncResult {
  const diff = diffFormAgainstInspection(opts.config, opts.inspection);
  const patched = applyCheckSyncPatch(opts.config, diff);
  return {
    path: opts.path,
    config: opts.config,
    patched,
    diff,
    yaml: diff.hasWrites ? serializeFormConfig(patched) : undefined,
  };
}

export function writeCheckSyncResult(result: CheckSyncResult): void {
  if (!result.yaml) return;
  writeFileSync(result.path, result.yaml, "utf8");
}
