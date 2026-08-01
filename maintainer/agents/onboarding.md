# Onboarding

## First day

1. Skim [`README.md`](../../README.md) + [`docs/guide.md`](../../docs/guide.md).
2. Read [`architecture.md`](./architecture.md) purity rules.
3. Read [`../phases/refactor.md`](../phases/refactor.md) — know what **not** to do in one giant PR.
4. Maps: [`../systems/core/README.md`](../systems/core/README.md), [`../systems/cli/README.md`](../systems/cli/README.md).
5. `pnpm install && pnpm typecheck && pnpm build && pnpm gform -- --help`

## Trace a command

Pick `gform run <form>`:

1. `packages/cli/src/commands/run/index.ts` — flags / policy merge
2. Core `runFormBatch` / `runForm` (today under `engine/runner.ts`)
3. Artifacts under `$GFORM_HOME/artifacts/`

After refactor waves G+: start at `packages/core/src/run/run.ts` instead.

## PR checklist

- [ ] Touched user docs? Update `apps/docs/.vitepress/sidebar.ts`
- [ ] New shared type? Under `src/types/…`
- [ ] No new `console.*` / raw `process.*` in core (unless inside `runtime/` during migration)
- [ ] Soft vs hard wall behavior preserved
- [ ] `pnpm typecheck && pnpm build`
