import type {
  BatchOverrides,
  BatchProvenance,
  FormRunStarters,
  PolicyExplicitFlags,
  ResolvedBatchOverrides,
  RunPolicy,
  RunPolicyName,
  RunSettingSource,
} from "../../types/run/index.js";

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
  explicit: PolicyExplicitFlags,
): BatchOverrides {
  const base = policy?.defaults ?? {};
  return {
    headed: explicit.headed ? cli.headed : (cli.headed ?? base.headed),
    keepOpen: explicit.keepOpen ? cli.keepOpen : (cli.keepOpen ?? base.keepOpen),
    auth: cli.auth,
    authProfile: cli.authProfile,
    skipInspect: cli.skipInspect,
    assist: explicit.assist ? cli.assist : (cli.assist ?? base.assist),
    preferAsk: cli.preferAsk,
    onPreferAsk: cli.onPreferAsk,
    onPreferAskText: cli.onPreferAskText,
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
    configPath: cli.configPath,
  };
}

function policySource(policy: RunPolicy): RunSettingSource {
  return `policy ${policy.name}`;
}

/**
 * CLI → named `--policy` → form YAML starters → engine defaults.
 * Surfaces provenance for run intro / `gform view`.
 */
export function resolveBatchOverrides(opts: {
  policy?: RunPolicy;
  cli: BatchOverrides;
  explicit: PolicyExplicitFlags;
  form: FormRunStarters;
}): ResolvedBatchOverrides {
  const merged = mergePolicyWithCli(opts.policy, opts.cli, opts.explicit);
  const sources: BatchProvenance = {
    headed: "default",
    repeat: "default",
    concurrency: "default",
    delay: opts.explicit.delay ? "--delay" : "default",
  };

  let headed: boolean;
  if (opts.explicit.headed) {
    headed = Boolean(opts.cli.headed);
    sources.headed = "--headed";
  } else if (opts.policy && opts.policy.defaults.headed !== undefined) {
    headed = Boolean(merged.headed);
    sources.headed = policySource(opts.policy);
  } else {
    headed = opts.form.headed;
    sources.headed = "form.yaml";
  }

  let repeat: number;
  if (opts.explicit.repeat) {
    repeat = Math.max(1, opts.cli.repeat ?? 1);
    sources.repeat = "--repeat";
  } else if (opts.policy && opts.policy.defaults.repeat !== undefined) {
    repeat = Math.max(1, merged.repeat ?? 1);
    sources.repeat = policySource(opts.policy);
  } else if (opts.form.repeat != null) {
    repeat = Math.max(1, opts.form.repeat);
    sources.repeat = "form.yaml";
  } else {
    repeat = 1;
    sources.repeat = "default";
  }

  let concurrency: number;
  if (opts.explicit.concurrency) {
    concurrency = Math.max(1, opts.cli.concurrency ?? 1);
    sources.concurrency = "--concurrency";
  } else if (opts.policy && opts.policy.defaults.concurrency !== undefined) {
    concurrency = Math.max(1, merged.concurrency ?? 1);
    sources.concurrency = policySource(opts.policy);
  } else {
    concurrency = 1;
    sources.concurrency = "default";
  }

  return {
    overrides: {
      ...merged,
      headed,
      repeat,
      concurrency,
    },
    sources,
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
