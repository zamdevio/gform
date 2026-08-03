# Policies

**Path today:** `packages/core/src/engine/run/policies.ts`

Named presets: `safe` | `demo` | `load` | `watch`.

`mergePolicyWithCli(policy, cli, explicitFlags)` — explicit CLI flags win.

Pure data + merge logic (good candidate to keep early). Defaults still describe headed/assist/strict behavior for the host to apply.

**Form YAML schema / headers / `gform show`:** see phase [`phases/policy.md`](../../phases/policy.md) (P1+ on hold). Shared live-form parse / field coverage: [`phases/form.md`](../../phases/form.md) — **active**; different surface from these run presets.
