# Contributing

Thanks for poking at gform. Keep changes small and honest.

## Layout

| Path | Role |
|------|------|
| `packages/core` | Engine (`@zamdevio/gform-core`) — no `commander` |
| `packages/cli` | Thin Commander host + interactive `--ask` |
| `docs/` | User docs (synced into `apps/docs`) |
| `maintainer/` | Contributor maps / phases (not published) |
| `forms/`, `profiles/` | Repo examples only — not core source |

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
pnpm docs:build
```

## Rules of thumb

1. Domain logic in core; CLI stays thin.
2. Never bypass CAPTCHA / org SSO — human assist only.
3. Prefer fixing limits via assist + clear run manifests over pretending walls don’t exist.
4. Update `docs/` + `apps/docs/.vitepress/sidebar.ts` together when adding pages.
5. Check `maintainer/phases/` before reinventing a subsystem.
6. Big core purity work: follow [`maintainer/phases/refactor.md`](maintainer/phases/refactor.md) wave-by-wave — do not one-shot it.
7. Agent rules: [`maintainer/agents/`](maintainer/agents/).

## PRs

- One concern per PR when possible.
- No secrets (`.env`, `storage-state.json`, auth dumps).
- Don’t push to `main` without review unless you’re the maintainer shipping intentionally.
