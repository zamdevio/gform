# Architecture guide

How gform code is organized and the purity rules we are moving toward.

Long-form execution plan: [`../phases/refactor.md`](../phases/refactor.md).  
Core maps: [`../systems/core/README.md`](../systems/core/README.md).

---

## 1. Package topology

```text
packages/
  core/     @zamdevio/gform-core — domain engine
  cli/      gform CLI host (Commander) — thin

apps/
  docs/     VitePress (thegform.pages.dev)

docs/       User docs (lowercase) — synced into apps/docs
forms/      Repo examples (_template) — not core source
profiles/   Repo examples — unused at runtime until wired
```

**Rule:** Domain logic in core. CLI = argv, colors, prompts, emit subscription, JSON envelope.

---

## 2. Core purity contract (target)

Absolute once Wave E–F of the refactor land:

- **No `console.*`** in `packages/core/src/**`.
- **No `process.*`** in core — env/TTY/signals via adapters or host hooks.
- **No direct file IO** — `ctx.adapters.fs` / `path` only.
- **No default adapters** — host always calls `createNodeRuntimeAdapters()` and passes them in.
- **Runtime factories** only from `@zamdevio/gform-core/runtime/node` — **not** the root barrel.

Today the codebase still violates these; do not add new violations.

---

## 3. Target `runXxx` pattern

```text
packages/core/src/<op>/run.ts  →  export async function runXxx(ctx, opts, host?)
packages/core/src/<op>/index.ts → barrel
```

**Signature:** `runXxx(ctx: CoreContext, opts: XxxRunOptions, host?: XxxHostHooks)`

- `ctx` — config + adapters + env + paths (+ run options)
- `host.emit?: RunEmitter` — streaming messages/progress
- Returns `{ payload, issues }`

CLI builds context, calls `runXxx`, renders or wraps `--json`.

---

## 4. Type & constant layout (target)

```text
packages/core/src/types/<domain>/index.ts
packages/core/src/shared/constants/<domain>.ts
```

- Shared exported types/interfaces live under `types/` — not beside impl files.
- Logic files **import and use** types/constants; they must **not** re-export `types/*` or `shared/*` barrels (no shim files like `config/types.ts`).
- Shared constants live under `shared/constants/` — not ad-hoc next to ops.

---

## 5. Logging

- Core emits `RunEvent` via `emitRunEvent`.
- CLI `createCliRunEmitter` pipes to chalk logger.
- `--json` → noop emitter + one stdout envelope.

See [`../systems/core/logging.md`](../systems/core/logging.md).

---

## 6. Health gates (Wave A+)

`pnpm typecheck`, `pnpm test`, `pnpm knip`, `pnpm madge:circular` — see [`../systems/health.md`](../systems/health.md) once Wave A adds it.
