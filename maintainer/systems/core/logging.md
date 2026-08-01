# Logging & emit (today → target)

## Today

`packages/core/src/utils/logger.ts` — chalk + **`console.log` / `console.error`**, optional `setLogSink` for `run.log`.

CLI and core share this logger. Hosts cannot cleanly subscribe without monkey-patching.

## Target (i18nprune pattern)

| Channel | Role |
|---------|------|
| `RunEmitter` | Streaming events: `run.message`, progress, started/completed |
| CLI human pipe | `createCliRunEmitter(run)` → maps events → styled logger |
| `--json` | **One** final envelope on stdout (`{ ok, kind, data, issues, meta }`) — not event NDJSON |

Core helpers (target paths):

```text
types/shared/run/     RunEmitter, RunEvent, …
shared/run/           emitRunEvent, noopRunEmitter, emitRunMessage
```

**Rules:**

- No `console.*` in `packages/core/src/**`
- Core never decides JSON vs human — host does
- Swallow emit errors so a bad host subscriber cannot crash the engine

See [`phases/refactor.md`](../../phases/refactor.md) Wave C–D.
