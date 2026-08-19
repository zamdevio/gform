# npm packages

**Locked.** Canonical SDK is a **separate package**. CLI `exports["./core"]` is an alias, not the product.

Same rule as Urus (`@zamdevio/urus` + `@zamdevio/urus-core`) when the matching tool org is unavailable.

---

## Published set

| npm name | Role |
|----------|------|
| **`gform`** | CLI (unscoped — we own this name). `bin`: `gform` |
| **`@zamdevio/gform-core`** | Engine. Zero Commander/Inquirer. Canonical embedder import |

Root `package.json` also has `exports["./core"]` so `gform/core` works if someone already installed the CLI.

```ts
import { createCoreContext } from "@zamdevio/gform-core";
import { createNodeRuntimeAdapters } from "@zamdevio/gform-core/runtime/node";
```

Do **not**:

- Drop `@zamdevio/gform-core` and ship core only as `gform/core`
- Rename the CLI to `@zamdevio/gform` while unscoped `gform` is ours
- Pretend `@gform/core` exists (no `gform` npm org)

Hold first dual publish until [`../phases/refactor.md`](../phases/refactor.md) Wave I / `active-phase.md` says so. The *names* are locked now.
