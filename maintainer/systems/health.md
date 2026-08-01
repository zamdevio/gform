# Health gates

Wired in **Wave A** ([`phases/refactor.md`](../phases/refactor.md)).

| Gate | Command | Role |
|------|---------|------|
| Typecheck | `pnpm typecheck` | tsc core + cli |
| Build | `pnpm build` | core tsc + cli tsup |
| Test | `pnpm test` | vitest (`packages/*/src/**/__tests__`) |
| Knip | `pnpm knip` | unused exports / deps (`knip.json`) |
| Madge | `pnpm madge:circular` | import cycles (`scripts/madge/run.mjs`) |
| Madge extras | `pnpm madge:orphans` / `madge:leaves` | advisory |
| Docs | `pnpm docs:build` | VitePress |

**Before claiming a wave done:** `pnpm typecheck && pnpm test && pnpm knip && pnpm madge:circular && pnpm build`.

### Notes

- Knip starts loose (`ignoreDependencies` for root host deps that tsup bundles / workspace wiring). Tighten as Waves B–G land.
- Madge runs **without** `--ts-config`: madge@8 crashes on TypeScript 7 (`ts.sys.readFile`). Peer Tools use TS 5.9; we keep TS 7 and extension-based scans.
