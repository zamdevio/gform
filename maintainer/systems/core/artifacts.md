# Artifacts & history

**Paths today:** `packages/core/src/engine/artifacts/` (`artifacts.ts`, `cache.ts`, `history.ts`, `guard.ts`, …)

## Artifacts

Per-run dir under `$GFORM_HOME/artifacts/`:

- `manifest.json` — status, **reason** + **message**, submit outcome, resolved answers, paths
- `run.log` — sink from logger
- `screenshots/`
- optional `pw-trace.zip`
- batches: parent `batch.json` + children (`reason`/`message` on child refs; no invented parent narrative)

Stable reason codes: `packages/core/src/shared/constants/reasons.ts` (`ok`, `once`, `skip-duplicates`, `unique-field`, `cancelled`, `signal`, `running`, `error`).

## History

Append-only `history.jsonl` — fingerprint, status, **reason** + **message**, policy, runId.

## Protect / write watch

`guard.ts` — shared by core + CLI:

- **Liveness** — `status=running` + mtime vs form timeout → skip/block `delete` / `clean` unless `--force`
- **Write watch** — ALS around live runs; warn if manifest / log / history mtime/size drifts outside owned writes

## Impurity today

Direct `node:fs` / `node:path`.

## Target

All writes through `ctx.adapters.fs`. Log lines via `RunEmitter` (`run.message`); CLI optionally mirrors to `run.log` file. JSON CLI mode: one envelope on stdout, not NDJSON of events. Shared artifact/history **query** layer: [`phases/central.md`](../../phases/central.md) C4 (draft).
