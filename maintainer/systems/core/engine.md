# Engine

**Paths today:** `packages/core/src/engine/{run,submit,inspect,library,artifacts,browser}/`

## Responsibilities

| Subdir | Modules | Role |
|--------|---------|------|
| `run/` | `runner`, `actions`, `variants`, `policies` | Batch/run loop, steps, pools, named presets |
| `submit/` | `submit`, `walls`, `human` | Submit classify + soft/hard walls + TTY assist |
| `inspect/` | `inspect`, `init`, `parse/` | Shared `FormModel` pipe + public metadata + YAML scaffold |
| `library/` | `library`, `answers` | add/rename/verify/delete/clean + resolved answers |
| `artifacts/` | `artifacts`, `history` | Run/batch dirs, manifests, history.jsonl |
| `browser/` | `browser`, `locale` | Playwright session, auth storage, button labels |

Fill / Next / dropdown / submit confirmation harden: [`../../shipped/core/fill-edge.md`](../../shipped/core/fill-edge.md). User catalog: `docs/edge-cases/`.

Barrels export **values only**; types live under `packages/core/src/types/<domain>/`.

## Data flow (today)

```text
FormConfig → resolveConfigForRun → launchSession → probePageGates
  → for step: runStep → (submit → classify / assist)
  → writeManifest + appendHistory
```

## Target (`runForm` / `runFormBatch`)

After refactor: `runForm(ctx, opts, host?)` → `{ payload, issues }` with `host.emit` for progress. No `process.*`, no direct `fs` — artifacts/history go through adapters. See [`runtime.md`](runtime.md) and [`phases/refactor.md`](../../phases/refactor.md).
