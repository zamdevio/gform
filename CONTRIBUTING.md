# Contributing

Thanks for poking at gform. Keep changes small and honest.

## Layout

| Path | Role |
|------|------|
| `packages/core` | Engine (`@zamdevio/gform-core`) — no `commander` |
| `packages/cli` | Thin Commander host + interactive `--ask` |
| `docs/` | User docs (synced into `apps/docs`) |
| `apps/docs` | VitePress site (homepage + sidebar live here; body from `docs/`) |
| `maintainer/` | Contributor maps / phases / planning (not published) |
| `forms/`, `profiles/` | Repo examples only — `_template.yaml` ships with npm; `profiles/` unused at runtime |

## Dev

```bash
pnpm install
pnpm exec playwright install chromium
pnpm build
pnpm gform -- --help
```

Docs site:

```bash
pnpm docs:dev      # http://localhost:8285
pnpm docs:sync:verify
pnpm docs:build
```

When adding or renaming a `docs/` page, update `apps/docs/.vitepress/sidebar.ts` (and nav in `config.mts` if needed) in the same change.

## Rules of thumb

1. Domain logic in core; CLI stays thin.
2. Never bypass CAPTCHA / org SSO — human assist only.
3. Prefer fixing limits via assist + clear run manifests over pretending walls don’t exist.
4. Update `docs/` + VitePress sidebar together when adding pages.
5. Check `maintainer/phases/` before reinventing a subsystem.
6. Big core purity work: follow [`maintainer/phases/refactor.md`](maintainer/phases/refactor.md) wave-by-wave — do not one-shot it.
7. Agent rules: [`maintainer/agents/`](maintainer/agents/).
8. User docs must match implementation — aliases, flags, and schema from code/tests, not memory.

## PRs

- One concern per PR when possible.
- No secrets (`.env`, `storage-state.json`, auth dumps).
- Don’t push to `main` without review unless you’re the maintainer shipping intentionally.
