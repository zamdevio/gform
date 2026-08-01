import type { FormConfig, Step } from "../config/types.js";
import type { VariantMode } from "../types/run/index.js";

export type { VariantMode } from "../types/run/index.js";

function pickIndex(length: number, runIndex: number, mode: VariantMode): number {
  if (length <= 0) return 0;
  if (mode === "random") return Math.floor(Math.random() * length);
  return (Math.max(1, runIndex) - 1) % length;
}

function applyTemplate(value: string, runIndex: number): string {
  return value
    .replaceAll("{{i}}", String(runIndex))
    .replaceAll("{{run}}", String(runIndex));
}

function resolveStep(step: Step, runIndex: number, mode: VariantMode): Step {
  switch (step.action) {
    case "radio":
    case "select": {
      const pool = step.pool;
      const raw =
        pool && pool.length > 0
          ? pool[pickIndex(pool.length, runIndex, mode)]!
          : step.value;
      return { ...step, value: applyTemplate(raw, runIndex), pool: undefined };
    }
    case "text": {
      const pool = step.pool;
      const raw =
        pool && pool.length > 0
          ? pool[pickIndex(pool.length, runIndex, mode)]!
          : step.value;
      return { ...step, value: applyTemplate(raw, runIndex), pool: undefined };
    }
    case "checkbox": {
      const pools = step.pools;
      const values =
        pools && pools.length > 0
          ? pools[pickIndex(pools.length, runIndex, mode)]!
          : step.values;
      return {
        ...step,
        values: values.map((v) => applyTemplate(v, runIndex)),
        pools: undefined,
      };
    }
    default:
      return step;
  }
}

/** Resolve pools/templates into a concrete config for one run. */
export function resolveConfigForRun(
  config: FormConfig,
  runIndex: number,
  mode?: VariantMode,
): FormConfig {
  const variantMode = mode ?? config.options.variantMode;
  return {
    ...config,
    steps: config.steps.map((step) => resolveStep(step, runIndex, variantMode)),
  };
}

export function configHasPools(config: FormConfig): boolean {
  return config.steps.some((step) => {
    if (step.action === "radio" || step.action === "text" || step.action === "select") {
      return Boolean(step.pool?.length);
    }
    if (step.action === "checkbox") {
      return Boolean(step.pools?.length);
    }
    return false;
  });
}
