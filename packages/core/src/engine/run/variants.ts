import type { FormConfig, Step } from "../../types/config/index.js";
import type { PooledStepLength, VariantMode } from "../../types/run/index.js";
import { ConfigError } from "../../utils/errors.js";

function pickIndex(length: number, runIndex: number, mode: VariantMode): number {
  if (length <= 0) return 0;
  if (mode === "random") return Math.floor(Math.random() * length);
  // rotate + zip: shared deterministic index (zip requires equal lengths first)
  return (Math.max(1, runIndex) - 1) % length;
}

function applyTemplate(value: string, runIndex: number): string {
  return value
    .replaceAll("{{i}}", String(runIndex))
    .replaceAll("{{run}}", String(runIndex));
}

function stepPoolLength(step: Step): number | undefined {
  if (
    step.action === "radio" ||
    step.action === "text" ||
    step.action === "select" ||
    step.action === "file"
  ) {
    if (step.action === "file") {
      if (step.pool?.length) return step.pool.length;
      if (step.urls?.length) return step.urls.length;
      return undefined;
    }
    return step.pool?.length ? step.pool.length : undefined;
  }
  if (step.action === "checkbox") {
    return step.pools?.length ? step.pools.length : undefined;
  }
  return undefined;
}

function stepPoolLabel(step: Step, index: number): string {
  if ("question" in step && typeof step.question === "string" && step.question.trim()) {
    return step.question.trim();
  }
  return `${step.action}#${index + 1}`;
}

/** Length of each pooled answerable step (for zip checks / show). */
export function listPooledStepLengths(config: FormConfig): PooledStepLength[] {
  const rows: PooledStepLength[] = [];
  for (let i = 0; i < config.steps.length; i += 1) {
    const step = config.steps[i]!;
    const length = stepPoolLength(step);
    if (length == null) continue;
    rows.push({ label: stepPoolLabel(step, i), length });
  }
  return rows;
}

/**
 * `variantMode: zip` requires ≥1 pool and equal lengths across pooled steps.
 * No-op for rotate/random.
 */
export function assertZipPoolLengths(
  config: FormConfig,
  mode?: VariantMode,
): void {
  const variantMode = mode ?? config.options.variantMode;
  if (variantMode !== "zip") return;

  const rows = listPooledStepLengths(config);
  if (!rows.length) {
    throw new ConfigError(
      "variantMode zip needs at least one step with pool/pools (persona slots).",
    );
  }
  const expected = rows[0]!.length;
  const mismatched = rows.filter((r) => r.length !== expected);
  if (mismatched.length) {
    const detail = rows.map((r) => `${r.label}=${r.length}`).join(", ");
    throw new ConfigError(
      `variantMode zip requires equal pool lengths across pooled steps (got ${detail}).`,
    );
  }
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
    case "file": {
      const pool = step.pool;
      const urls = step.urls;
      if (pool && pool.length > 0) {
        const raw = pool[pickIndex(pool.length, runIndex, mode)]!;
        return {
          ...step,
          source: { type: "local" as const, path: applyTemplate(raw, runIndex) },
          pool: undefined,
          urls: undefined,
        };
      }
      if (urls && urls.length > 0) {
        const raw = urls[pickIndex(urls.length, runIndex, mode)]!;
        return {
          ...step,
          source: { type: "remote" as const, url: applyTemplate(raw, runIndex) },
          urls: undefined,
          pool: undefined,
        };
      }
      const source = step.source
        ? step.source.type === "local"
          ? {
              ...step.source,
              path: applyTemplate(step.source.path, runIndex),
            }
          : step.source.type === "remote"
            ? {
                ...step.source,
                url: applyTemplate(step.source.url, runIndex),
              }
            : {
                ...step.source,
                id: step.source.id
                  ? applyTemplate(step.source.id, runIndex)
                  : step.source.id,
                link: step.source.link
                  ? applyTemplate(step.source.link, runIndex)
                  : step.source.link,
              }
        : undefined;
      return {
        ...step,
        source,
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
  assertZipPoolLengths(config, variantMode);
  return {
    ...config,
    steps: config.steps.map((step) => resolveStep(step, runIndex, variantMode)),
  };
}

export function configHasPools(config: FormConfig): boolean {
  return listPooledStepLengths(config).length > 0;
}
