# GForm docs site (`apps/docs`)

VitePress app for user-facing documentation. **Source of truth:** root `docs/`; synced copy: `apps/docs/content/` (gitignored — run `pnpm docs:sync`).

## Maintainer note: sidebar

Navigation is **manual** in `apps/docs/.vitepress/sidebar.ts`. When you add, rename, or remove pages under `docs/`, update the sidebar in the same change.

## Theme

Extensions live in `.vitepress/theme/` (`custom.css` + `index.ts`). Palette: slate surfaces, cyan brand (CLI accent), amber accent glow.

- Logo / favicon: `.vitepress/public/gform.svg`

## Scripts

From repo root:

- `pnpm docs:sync` — `docs/` → `apps/docs/content/`
- `pnpm docs:sync:verify` — idempotent sync gate (CI)
- `pnpm docs:dev` — sync watch + VitePress dev (port **8285**)
- `pnpm docs:build` — production build
- `pnpm docs:deploy` — build + deploy to Cloudflare Pages (`thegform.pages.dev`)

Custom home page: `apps/docs/index.md` (YAML `layout: home`) is copied to `content/index.md` on sync — not sourced from `docs/README.md`.

New user-journey pages to keep in the sidebar: `install`, `concepts`, `inspect-verify`, `roadmap` (plus existing topic guides).
