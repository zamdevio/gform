# Git

- Conventional commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- Prefer scopes: `docs(maintainer):` for `maintainer/` maps; plain `docs:` (or `docs(user):`) when only `docs/` / `apps/docs` change. Mixed user+maintainer docs → `docs(maintainer):` is fine if the commit is mainly contributor maps.
- Do **not** `git push` / publish unless the user explicitly asks.
- Do not amend pushed commits; do not `--force` main.
- Keep secrets out of history (`auth/*.json`, `.env`).
- Version bumps / npm publish: only when actively releasing (checklist TBD).
