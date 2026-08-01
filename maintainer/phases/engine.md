# Phase: `packages/core/src/engine` subdirectory layout

> **Draft — move-only refactor.** Do after Wave B shim cleanup; prefer before or early in Wave C so emit/logger touch fewer flat files.

**Goal:** Stop the 15-file flat `engine/` dump. Group by domain with barrels; **no behavior change**.

---

## Proposed tree

```
packages/core/src/engine/
  run/
    runner.ts
    actions.ts
    variants.ts
    policies.ts
    index.ts          # values only — types stay in types/run
  submit/
    submit.ts
    walls.ts
    human.ts
    index.ts
  inspect/
    inspect.ts
    init.ts           # scaffold from URL — inspect-adjacent
    index.ts
  library/
    library.ts        # add/rename/verify/delete/clean
    answers.ts        # resolved answers / uniqueness helpers
    index.ts
  artifacts/
    artifacts.ts
    history.ts
    index.ts
  browser/
    browser.ts
    locale.ts
    index.ts
  __tests__/          # keep co-located or mirror subdirs
```

**Root `engine/`:** no leaf logic files — only subdirs + optional `README` if useful (prefer systems sheets).

---

## Rules

- Logic files **import** types from `types/<domain>`; barrels export **functions/consts only**.
- Update root `packages/core/src/index.ts` import paths once; public API names unchanged.
- Madge circular must stay green; adjust barrels if a cycle appears (prefer leaf→leaf over barrel→barrel).
- Move tests with modules; fix vitest paths.
- Update `maintainer/systems/core/*` maps in the same change.

---

## Ordering

1. Shim/re-export cleanup done.
2. This layout move (one commit).
3. Then Wave C emit / logger sink.

---

## Open

Exact home for `init.ts` (inspect vs library) — draft puts it under **inspect** (URL→YAML). Flip to library if you prefer “library write” grouping.
