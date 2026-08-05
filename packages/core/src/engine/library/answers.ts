import type { FormConfig, Step } from "../../types/config/index.js";
import type { ResolvedAnswer, RunManifest } from "../../types/artifacts/index.js";
import {
  listArtifactEntries,
  readBatchManifest,
  readManifest,
} from "../artifacts/artifacts.js";
import { getGformHome } from "../../paths/home.js";

/** Snapshot answerable steps after pool resolution. */
export function extractResolvedAnswers(config: FormConfig): ResolvedAnswer[] {
  const out: ResolvedAnswer[] = [];
  for (const step of config.steps) {
    switch (step.action) {
      case "radio":
      case "text":
      case "select":
        out.push({
          action: step.action,
          question: step.question,
          value: step.value,
        });
        break;
      case "checkbox":
        out.push({
          action: step.action,
          question: step.question,
          values: [...step.values],
        });
        break;
      case "file": {
        let value = "(assist)";
        if (step.source?.type === "local") value = step.source.path;
        else if (step.source?.type === "remote") value = step.source.url;
        else if (step.source?.type === "gdrive") {
          value = step.source.id
            ? `gdrive:${step.source.id}`
            : step.source.link ?? "gdrive";
        } else if (step.pool?.length) value = step.pool[0]!;
        else if (step.urls?.length) value = step.urls[0]!;
        out.push({
          action: step.action,
          question: step.question,
          value,
        });
        break;
      }
      default:
        break;
    }
  }
  return out;
}

export function formatAnswersBlock(
  answers: ResolvedAnswer[] | undefined,
  submit?: RunManifest["submit"],
): string {
  const lines: string[] = [];
  if (answers?.length) {
    lines.push("Answers (resolved)");
    answers.forEach((a, i) => {
      const q = a.question ?? "";
      const val =
        a.values != null ? a.values.join(", ") : (a.value ?? "");
      lines.push(`  ${i + 1}. ${a.action}  ${q} → ${val}`);
    });
  }
  if (submit) {
    lines.push(
      `Submit: ${submit.outcome}${submit.evidence ? ` (${submit.evidence})` : ""}`,
    );
  }
  return lines.join("\n");
}

function answerValueForQuestion(
  answers: ResolvedAnswer[],
  question: string,
): string | null {
  const q = question.trim().toLowerCase();
  const hit = answers.find(
    (a) => a.question?.trim().toLowerCase() === q,
  );
  if (!hit) return null;
  if (hit.values) return JSON.stringify(hit.values);
  return hit.value ?? null;
}

/** Field signature for unique.fields checks. */
export function uniqueFieldSignature(
  config: FormConfig,
  answers: ResolvedAnswer[],
): string | null {
  const unique = config.options.unique;
  if (!unique?.fields?.length) return null;
  const parts: string[] = [];
  for (const field of unique.fields) {
    const val = answerValueForQuestion(answers, field);
    parts.push(`${field}=${val ?? ""}`);
  }
  return parts.join("\n");
}

/**
 * True if a successful prior run already used the same unique field values.
 * scope=batch → only check signatures already seen this batch.
 * scope=history → this batch + successful solo runs + successful children inside batches.
 */
export function hasUniqueFieldCollision(opts: {
  form: string;
  signature: string;
  scope: "history" | "batch";
  batchSeen: Set<string>;
  home?: string;
}): boolean {
  if (opts.scope === "batch") {
    return opts.batchSeen.has(opts.signature);
  }

  if (opts.batchSeen.has(opts.signature)) return true;

  const home = opts.home ?? getGformHome();
  for (const entry of listArtifactEntries(home)) {
    if (entry.form !== opts.form) continue;

    if (entry.kind === "run") {
      if (entry.status !== "success") continue;
      if (manifestHasUniqueSignature(entry.path, opts.signature)) return true;
      continue;
    }

    // Batches are top-level list entries; child runs live under the batch dir.
    const batch = readBatchManifest(entry.path);
    for (const child of batch?.children ?? []) {
      if (child.status !== "success") continue;
      if (manifestHasUniqueSignature(child.dir, opts.signature)) return true;
    }
  }
  return false;
}

function manifestHasUniqueSignature(dir: string, signature: string): boolean {
  const manifest = readManifest(dir);
  if (!manifest?.answers?.length) return false;
  return manifest.uniqueSignature === signature;
}

export function stepSummary(step: Step, index: number): string {
  const n = index + 1;
  if ("question" in step && typeof step.question === "string") {
    const pool =
      "pool" in step && step.pool?.length
        ? ` pool=${step.pool.length}`
        : "pools" in step && step.pools?.length
          ? ` pools=${step.pools.length}`
          : "urls" in step && step.urls?.length
            ? ` urls=${step.urls.length}`
            : "";
    const val =
      step.action === "file"
        ? (() => {
            const src =
              step.source?.type === "local"
                ? ` = ${step.source.path.slice(0, 40)}`
                : step.source?.type === "remote"
                  ? ` = ${step.source.url.slice(0, 40)}`
                  : step.source?.type === "gdrive"
                    ? ` = gdrive:${(step.source.id ?? "link").slice(0, 32)}`
                    : " = (assist)";
            const gates = [
              step.accept?.length ? ` accept=[${step.accept.join(",")}]` : "",
              step.maxFiles != null ? ` maxFiles=${step.maxFiles}` : "",
              step.maxBytes != null ? ` maxBytes=${step.maxBytes}` : "",
            ].join("");
            return `${src}${gates}`;
          })()
        : "value" in step
          ? ` = ${String(step.value).slice(0, 40)}`
          : "values" in step
            ? ` = [${step.values.join(", ").slice(0, 40)}]`
            : "";
    return `${n}. ${step.action} — ${step.question}${val}${pool}`;
  }
  if (step.action === "wait") return `${n}. wait ${step.ms}ms`;
  return `${n}. ${step.action}`;
}
