import type { FormConfig, Step } from "@zamdevio/gform-core";

export type PoolRow = {
  label: string;
  length: number;
};

function stepPoolLength(step: Step): number | undefined {
  if ("pool" in step && step.pool?.length) return step.pool.length;
  if ("pools" in step && step.pools?.length) return step.pools.length;
  return undefined;
}

function stepLabel(step: Step, index: number): string {
  if ("question" in step && typeof step.question === "string" && step.question.trim()) {
    return step.question.trim();
  }
  return `${step.action}#${index + 1}`;
}

/** Answerable steps that carry a pool/pools — for `gform show` summary. */
export function listPoolRows(config: FormConfig): PoolRow[] {
  const rows: PoolRow[] = [];
  for (let i = 0; i < config.steps.length; i += 1) {
    const step = config.steps[i]!;
    const length = stepPoolLength(step);
    if (length == null) continue;
    rows.push({ label: stepLabel(step, i), length });
  }
  return rows;
}

/** True when pooled steps disagree on length (zip will care; rotate can desync). */
export function poolsHaveUnequalLengths(rows: PoolRow[]): boolean {
  if (rows.length < 2) return false;
  const first = rows[0]!.length;
  return rows.some((r) => r.length !== first);
}
