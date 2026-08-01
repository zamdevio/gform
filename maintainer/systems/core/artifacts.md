# Artifacts & history

**Paths today:** `packages/core/src/engine/{artifacts,history}.ts`

## Artifacts

Per-run dir under `$GFORM_HOME/artifacts/`:

- `manifest.json` — status, submit outcome, resolved answers, paths
- `run.log` — sink from logger
- `screenshots/`
- optional `pw-trace.zip`
- batches: parent dir + children

## History

Append-only `history.jsonl` — fingerprint, status, policy, runId.

## Impurity today

Direct `node:fs` / `node:path`.

## Target

All writes through `ctx.adapters.fs`. Log lines via `RunEmitter` (`run.message`); CLI optionally mirrors to `run.log` file. JSON CLI mode: one envelope on stdout, not NDJSON of events.
