# Agents & contributors

Guides for humans and coding agents working in gform.

| Page | What it covers |
|------|----------------|
| [**Architecture**](./architecture.md) | Topology, core purity, `runXxx`, types/constants layout, runtime subpaths |
| [**Tree**](./tree.md) | Where types/constants live — no exports from logic files |
| [**Rules**](./rules.md) | TypeScript/ESM, logging, errors, non-interactive safety |
| [**Git**](./git.md) | Commits, no surprise pushes, version notes |
| [**Onboarding**](./onboarding.md) | First-day path + PR checklist |

---

## Onboarding (first steps)

1. Read [`onboarding.md`](./onboarding.md).
2. `pnpm install`, `pnpm typecheck`, `pnpm build`.
3. Active work: [`../phases/active-phase.md`](../phases/active-phase.md).
4. Long arc: [`../phases/refactor.md`](../phases/refactor.md) (runtime-agnostic core).
5. Before reinventing: [`../shipped/README.md`](../shipped/README.md).

---

## Repo layout (mental model)

| Layer | Path | Notes |
|-------|------|--------|
| **Engine** | `packages/core` | Domain logic; target: no `console`/`process`/raw `node:fs` |
| **CLI host** | `packages/cli` | argv, banners, prompts, emit→logger, `--json` |
| **Docs site** | `apps/docs` | VitePress; sync from `docs/` |
| **Plans** | `maintainer/phases/` | When to work on what |
| **Maps** | `maintainer/systems/` | How subsystems wire |

---

## Docs site (VitePress)

`docs/` (lowercase) syncs into `apps/docs/content/`. Update `apps/docs/.vitepress/sidebar.ts` in the same change when adding/renaming pages.

**`docs/**` = end-user.** No sprint language, no `maintainer/` links in public prose.
