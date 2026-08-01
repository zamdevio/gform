# Runtime adapters & context (target)

**Not implemented yet** — tracked in [`phases/refactor.md`](../../phases/refactor.md).

## Ports (types only on root barrel)

```text
types/runtime/
  fs.ts path.ts system.ts network.ts   # capability ports
  adapters.ts                          # RuntimeAdapters = fs & path & system & …
  kind.ts                              # 'node' | … later
types/context/
  coreContext.ts                       # config + adapters + env + paths + run?
```

## Impls (subpath only)

```text
runtime/node/…          # may import node:*
runtime/exports/node.ts
package.json exports:
  "./runtime/node": …   # @zamdevio/gform-core/runtime/node
```

**Never** re-export `createNodeRuntimeAdapters` from the root `@zamdevio/gform-core` barrel.

## Context factory

```ts
createCoreContext({ config, adapters, env, paths, run? })
// no default adapters — host always injects
```

## Why

- Root SDK stays Workers-safe / runtime-agnostic
- Hosts that need Node IO import the subpath and pass adapters in
- Ops share one upstream context instead of re-resolving cwd/env/fs
