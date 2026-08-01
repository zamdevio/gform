# Health gates

**Status:** scaffolding planned in [`phases/refactor.md`](../phases/refactor.md) **Wave A** — not fully wired yet.

| Gate | Command (target) | Role |
|------|------------------|------|
| Typecheck | `pnpm typecheck` | tsc core + cli |
| Build | `pnpm build` | core tsc + cli tsup |
| Test | `pnpm test` | vitest (Wave A) |
| Knip | `pnpm knip` | unused exports/deps (Wave A) |
| Madge | `pnpm madge:circular` | circular deps (Wave A) |
| Docs | `pnpm docs:build` | VitePress |

Until Wave A lands, **required** gates are `typecheck` + `build` (+ manual CLI smoke).
