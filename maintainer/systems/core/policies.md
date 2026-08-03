# Policies

**Path today:** `packages/core/src/engine/run/policies.ts`

Named presets: `safe` | `demo` | `load` | `watch`.

`mergePolicyWithCli(policy, cli, explicitFlags)` — explicit CLI flags win.

Pure data + merge logic (good candidate to keep early). Defaults still describe headed/assist/strict behavior for the host to apply.

**Form YAML schema / headers / `gform show`:** see phase [`phases/policy.md`](../../phases/policy.md) (P1+ open). Shared live-form parse / field coverage: [`shipped/core/parse.md`](../../shipped/core/parse.md) — **shipped**; different surface from these run presets.
