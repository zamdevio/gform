# Logging & emit

## Today (Wave C)

| Layer | Role |
|-------|------|
| `types/shared/run` | `RunEvent` / `RunEmitter` / `OperationId` |
| `shared/run` | `emitRunEvent`, `emitRunMessage`, `noopRunEmitter` |
| `utils/logger.ts` | **Bridge only** — no chalk / no `console.*`; `setHostEmit` + `setLogSink` |
| CLI `shared/logger/` | Human sink — `[gform] [info] …` + quiet/silent/json policy |
| CLI `createCliRunEmitter` | Maps `run.message` → CLI logger |

**Rules:** no `console.*` in `packages/core/src/**`; host chooses human vs json; emit errors swallowed.

See [`../cli/emit.md`](../cli/emit.md), [`phases/logger.md`](../../phases/logger.md), [`phases/refactor.md`](../../phases/refactor.md) Wave C–D.
