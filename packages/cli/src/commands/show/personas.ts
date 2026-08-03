import type { FormConfig, Step } from "@zamdevio/gform-core";
import type { PersonaRow } from "../../types/show/index.js";

function slotValue(step: Step, slot: number): string | undefined {
  if (step.action === "radio" || step.action === "text" || step.action === "select") {
    const v = step.pool?.[slot];
    return v != null ? String(v) : undefined;
  }
  if (step.action === "checkbox") {
    const row = step.pools?.[slot];
    return row ? row.join(", ") : undefined;
  }
  return undefined;
}

function stepLabel(step: Step, index: number): string {
  if ("question" in step && typeof step.question === "string" && step.question.trim()) {
    return step.question.trim();
  }
  return `${step.action}#${index + 1}`;
}

/**
 * Build aligned persona rows for `variantMode: zip` (caller must ensure equal lengths).
 */
export function listZipPersonaRows(config: FormConfig): PersonaRow[] {
  const pooled: Array<{ label: string; step: Step }> = [];
  for (let i = 0; i < config.steps.length; i += 1) {
    const step = config.steps[i]!;
    const has =
      (step.action === "radio" || step.action === "text" || step.action === "select")
        ? Boolean(step.pool?.length)
        : step.action === "checkbox"
          ? Boolean(step.pools?.length)
          : false;
    if (!has) continue;
    pooled.push({ label: stepLabel(step, i), step });
  }
  if (!pooled.length) return [];

  const length =
    pooled[0]!.step.action === "checkbox"
      ? pooled[0]!.step.pools!.length
      : (pooled[0]!.step as { pool: string[] }).pool.length;

  const rows: PersonaRow[] = [];
  for (let slot = 0; slot < length; slot += 1) {
    const cells: string[] = [];
    for (const p of pooled) {
      const value = slotValue(p.step, slot);
      if (value != null) cells.push(`${p.label}=${value}`);
    }
    rows.push({ index: slot + 1, cells });
  }
  return rows;
}
