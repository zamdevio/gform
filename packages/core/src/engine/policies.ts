import type { BatchOverrides } from "./runner.js";
import type { VariantMode } from "./variants.js";

export type RunPolicyName = "safe" | "demo" | "load" | "watch";

export type RunPolicy = {
  name: RunPolicyName;
  description: string;
  defaults: BatchOverrides & {
    headed?: boolean;
    repeat?: number;
    concurrency?: number;
    delay?: string;
    once?: boolean;
    skipDuplicates?: boolean;
    continueOnError?: boolean;
    strict?: boolean;
    variantMode?: VariantMode;
  };
};

export const RUN_POLICIES: Record<RunPolicyName, RunPolicy> = {
  safe: {
    name: "safe",
    description: "Single headless submit; block duplicates; strict captcha (no assist)",
    defaults: {
      headed: false,
      repeat: 1,
      concurrency: 1,
      once: true,
      skipDuplicates: true,
      strict: true,
      variantMode: "rotate",
    },
  },
  demo: {
    name: "demo",
    description: "One headed run; soft walls pause for human assist on TTY",
    defaults: {
      headed: true,
      repeat: 1,
      concurrency: 1,
      skipDuplicates: false,
      once: false,
      variantMode: "rotate",
    },
  },
  load: {
    name: "load",
    description: "Parallel varied repeats with dedupe (uses step pools)",
    defaults: {
      headed: false,
      repeat: 10,
      concurrency: 5,
      skipDuplicates: true,
      once: false,
      continueOnError: true,
      variantMode: "rotate",
    },
  },
  watch: {
    name: "watch",
    description: "Headed single run, keep browser open; soft walls can assist",
    defaults: {
      headed: true,
      repeat: 1,
      concurrency: 1,
      keepOpen: true,
      variantMode: "rotate",
    },
  },
};

export function listPolicies(): RunPolicy[] {
  return Object.values(RUN_POLICIES);
}

export function getPolicy(name: string): RunPolicy {
  const key = name as RunPolicyName;
  const policy = RUN_POLICIES[key];
  if (!policy) {
    const known = Object.keys(RUN_POLICIES).join(", ");
    throw new Error(`Unknown policy "${name}". Known: ${known}`);
  }
  return policy;
}

/**
 * Merge policy defaults with explicit CLI overrides.
 * Explicit values win when the user actually set them (via provided flags map).
 */
export function mergePolicyWithCli(
  policy: RunPolicy | undefined,
  cli: BatchOverrides,
  explicit: {
    headed?: boolean;
    repeat?: boolean;
    concurrency?: boolean;
    delay?: boolean;
    once?: boolean;
    skipDuplicates?: boolean;
    continueOnError?: boolean;
    strict?: boolean;
    keepOpen?: boolean;
    variantMode?: boolean;
    assist?: boolean;
  },
): BatchOverrides {
  const base = policy?.defaults ?? {};
  return {
    headed: explicit.headed ? cli.headed : (cli.headed ?? base.headed),
    keepOpen: explicit.keepOpen ? cli.keepOpen : (cli.keepOpen ?? base.keepOpen),
    auth: cli.auth,
    authPath: cli.authPath,
    skipInspect: cli.skipInspect,
    assist: explicit.assist ? cli.assist : (cli.assist ?? base.assist),
    repeat: explicit.repeat ? cli.repeat : (cli.repeat ?? base.repeat),
    delay: explicit.delay ? cli.delay : (cli.delay ?? base.delay),
    concurrency: explicit.concurrency
      ? cli.concurrency
      : (cli.concurrency ?? base.concurrency),
    once: explicit.once ? cli.once : (cli.once ?? base.once),
    skipDuplicates: explicit.skipDuplicates
      ? cli.skipDuplicates
      : (cli.skipDuplicates ?? base.skipDuplicates),
    continueOnError: explicit.continueOnError
      ? cli.continueOnError
      : (cli.continueOnError ?? base.continueOnError),
    strict: explicit.strict ? cli.strict : (cli.strict ?? base.strict),
    variantMode: explicit.variantMode
      ? cli.variantMode
      : (cli.variantMode ?? base.variantMode),
    trace: cli.trace,
    pwTrace: cli.pwTrace,
    debug: cli.debug,
    policy: cli.policy ?? policy?.name,
  };
}

export function formatPolicyFlags(flags: {
  fillable: boolean;
  looksClosed: boolean;
  looksLoginWall: boolean;
  looksAlreadyResponded: boolean;
  hasFileUpload: boolean;
  invisibleCaptchaOnSubmit: boolean | null;
}): string {
  const tags: string[] = [];
  if (flags.looksClosed) tags.push("closed");
  if (flags.looksLoginWall) tags.push("login");
  if (flags.looksAlreadyResponded) tags.push("already");
  if (flags.hasFileUpload) tags.push("file-upload");
  if (flags.invisibleCaptchaOnSubmit) tags.push("captcha");
  if (flags.fillable && tags.length === 0) tags.push("ok");
  else if (flags.fillable) tags.push("fillable");
  return tags.join(",") || "unknown";
}
