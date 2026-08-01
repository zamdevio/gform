# Policies

**Path today:** `packages/core/src/engine/policies.ts`

Named presets: `safe` | `demo` | `load` | `watch`.

`mergePolicyWithCli(policy, cli, explicitFlags)` — explicit CLI flags win.

Pure data + merge logic (good candidate to keep early). Defaults still describe headed/assist/strict behavior for the host to apply.
