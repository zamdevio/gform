# Maintainer directory

Contributor-only planning and systems maps. **`docs/`** is user-facing; **`maintainer/`** is not published.

---

## Layout

| Need | Where |
|------|--------|
| **What to build next** | [`phases/active-phase.md`](phases/active-phase.md) |
| **Limits / assist** | [`phases/limits.md`](phases/limits.md) |
| **What not to redo** | [`shipped/README.md`](shipped/README.md) |
| **How subsystems wire** | [`systems/core-cli.md`](systems/core-cli.md), [`systems/cli.md`](systems/cli.md) |

**Engine truth:** domain logic in **`packages/core`** (`@zamdevio/gform-core`). CLI is a thin commander host in **`packages/cli`** (interactive `--ask` UI lives here).

**Scratch:** **`maintainer/temp/`** (gitignored — never commit).
