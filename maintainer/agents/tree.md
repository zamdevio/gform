# Tree layout — types, constants, barrels

Cursor twin: [`.cursor/rules/tree.mdc`](../../.cursor/rules/tree.mdc).

## Why

Wave B pulled public types into `packages/core/src/types/*`. Sliding `export type` back into logic (`library.ts`, CLI `render.ts`) recreates shim mess. Same rule for constants and for the CLI host. Fat single files without subdir barrels are the next failure mode — split early.

## Prefer

```text
<module>/
  index.ts       # barrel (functions / values)
  a.ts
  b.ts
  __tests__/
```

- Major systems → subdirs (`system/`, `engine/browser/`, `commands/clean/`).
- Each subdir: small files + `index.ts` barrel.
- Callers import the barrel when possible.

## Core

```text
packages/core/src/
  types/<domain>/index.ts     # CleanPreview, HostKind, RunManifest, …
  shared/constants/           # GFORM_CORE_API, browser id lists, …
  engine|config|system|…      # functions only — import types/constants, don’t export them
```

Root barrel (`packages/core/src/index.ts`) may re-export **types** and **functions** for the public package API. Logic modules must not re-export `types/*`.

## CLI

```text
packages/cli/src/
  types/<domain>/index.ts     # CleanScope, CliRunOptions, LogGate, ListSlice, …
  shared/constants/           # CLI_NAME, CLEAN_SCOPES, DEFAULT_LIST_TOP, …
  commands/<cmd>/             # index.ts + render.ts / pick.ts — no exported types
  shared/<tool>/              # listing/, logger/ — split + barrel
```

## Do / don’t

| Do | Don’t |
|----|--------|
| `import type { CleanPreview } from "../../types/library/index.js"` | `export type CleanPreview` in `library.ts` |
| `import { CLEAN_SCOPES } from "../constants/index.js"` | String scope lists inline in commands |
| `system/browsers/{windows,linux,index}.ts` when discovery grows | One 500-line `browsers.ts` forever |
| Add `types/<domain>/` when the concept is real | Dump into `types/misc` or `utils/types` |

## Related

- [`rules.md`](./rules.md) — broader engineering rules  
- [`architecture.md`](./architecture.md) — package topology  
- [`../systems/core/README.md`](../systems/core/README.md) — core maps  
