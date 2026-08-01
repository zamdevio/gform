# Engine

**Paths today:** `packages/core/src/engine/{runner,actions,submit,variants,answers,inspect,init}.ts`

## Responsibilities

| Module | Role |
|--------|------|
| `runner.ts` | `runForm` / `runFormBatch` — inspect gates, step loop, manifests, history |
| `actions.ts` | Per-step Playwright fills (radio/checkbox/text/select/next/back/submit/pause/wait) |
| `submit.ts` | Click Submit + classify outcome (`ok\|captcha\|login\|…`) |
| `variants.ts` | Pool rotate/random resolution per repeat |
| `answers.ts` | Resolved answers for manifests / `run show` |
| `inspect.ts` | Public form metadata + risk flags |
| `init.ts` | Scaffold YAML from URL |

## Data flow (today)

```text
FormConfig → resolveConfigForRun → launchSession → probePageGates
  → for step: runStep → (submit → classify / assist)
  → writeManifest + appendHistory
```

## Target (`runForm` / `runFormBatch`)

After refactor: `runForm(ctx, opts, host?)` → `{ payload, issues }` with `host.emit` for progress. No `process.*`, no direct `fs` — artifacts/history go through adapters. See [`runtime.md`](runtime.md) and [`phases/refactor.md`](../../phases/refactor.md).
