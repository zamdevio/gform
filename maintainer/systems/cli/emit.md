# CLI emit pipe

Core never writes `console.*`. It bridges through `utils/logger.ts` → `emitRunMessage(hostEmit, …)`.

## Wire

1. Root `preAction` builds `CliRunOptions` from globals (`--quiet`, `--silent`, `--json`, …).
2. `setHostEmit(createCliRunEmitter(run))` — or `undefined` when `--json` (human sink off).
3. `setActiveOp(commandName)` so events carry `op`.
4. `renderRunEvent` maps `run.message` → `logger.info|success|warn|err|debug|step`.

Optional `next` on `createCliRunEmitter` can mirror into `run.log` (today: core `setLogSink` still used inside `runForm`).

## Policy (summary)

| Gate | quiet | silent | json |
|------|-------|--------|------|
| info / tip / notice / step | off | off | off |
| warn | **on** | off | off |
| err | always | always | always (stderr) |
| banner | **on** | off | off |
| debug | needs `--debug` | off | off |

See [`phases/logger.md`](../../phases/logger.md).
