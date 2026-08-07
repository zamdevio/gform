# Core systems map

Maps for `@zamdevio/gform-core` — **how the engine wires today**, plus the **target** runtime-agnostic shape from [`phases/refactor.md`](../../phases/refactor.md).

User docs stay in `docs/` (lowercase). This folder is maintainer-only.

## Sheets

| Doc | Covers |
|-----|--------|
| [`engine.md`](engine.md) | Runner, actions, submit classify, variants |
| [`config.md`](config.md) | YAML schema, load, form lookup |
| [`paths.md`](paths.md) | `$GFORM_HOME`, library dirs, stamps · **platform defaults plan** |
| [`artifacts.md`](artifacts.md) | Run/batch manifests, history |
| [`browser.md`](browser.md) | Playwright session, auth storage, keep-open |
| [`walls.md`](walls.md) | Soft vs hard walls, human assist |
| [`policies.md`](policies.md) | Named run presets + CLI merge |
| [`library.md`](library.md) | add / rename / verify / delete / clean |
| [`logging.md`](logging.md) | **Today:** chalk logger · **Target:** `RunEmitter` + host pipe |
| [`debug.md`](debug.md) | Opt-in `-d` breadcrumbs · live `└──` · `run.log` `DBG` (shipped D0–D1) |
| [`runtime.md`](runtime.md) | **Target:** adapters, `CoreContext`, subpath exports |

## Topology (today)

```text
packages/core/src/
  config/     schema + load
  engine/     run/ submit/ inspect/ library/ artifacts/ browser/
  types/      public domain types
  paths/      GFORM_HOME
  utils/      logger, errors, time
  index.ts    fat barrel (everything)
```

Core still imports `node:*`, touches `process.*`, and `console.*` via `utils/logger.ts`. That is the debt the refactor clears.

## Topology (target — after refactor)

```text
packages/core/src/
  types/              public shapes (domain barrels)
  shared/constants/   stable codes / defaults
  shared/run/         emitRunEvent, noopRunEmitter
  <op>/run.ts         runXxx(ctx, opts, host?)
  runtime/            node (web later) — NOT on root barrel
  index.ts            ops + types only (no adapters, no node:*)
```

Host:

```ts
import { createCoreContext, runForm } from '@zamdevio/gform-core';
import { createNodeRuntimeAdapters } from '@zamdevio/gform-core/runtime/node';

const adapters = createNodeRuntimeAdapters();
const ctx = createCoreContext({ adapters, /* env, paths, config */ });
const { payload, issues } = await runForm(ctx, opts, { emit: cliEmitter });
```

## Related

- CLI host: [`../cli/README.md`](../cli/README.md)
- Systems hub / package split: [`../README.md`](../README.md)
- Soft/hard walls: [`walls.md`](walls.md)
- Ordered refactor: [`../../phases/refactor.md`](../../phases/refactor.md)
