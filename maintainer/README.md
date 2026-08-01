# Maintainer directory

Contributor-only planning and systems maps. **`docs/`** is user-facing; **`maintainer/`** is not published.

---

## Layout

| Need | Where |
|------|--------|
| **What to build next** | [`phases/active-phase.md`](phases/active-phase.md) |
| **Core refactor (waves)** | [`phases/refactor.md`](phases/refactor.md) |
| **Engine subdirs** | [`phases/engine.md`](phases/engine.md) |
| **CLI logger / quiet / json** | [`phases/logger.md`](phases/logger.md) |
| **Command + flag aliases** | [`phases/aliases.md`](phases/aliases.md) |
| **Terminal protocols / live / timers** | [`phases/terminal.md`](phases/terminal.md) |
| **version + state cache** | [`phases/version.md`](phases/version.md) |
| **GitHub Actions (OS matrix)** | [`phases/ci.md`](phases/ci.md) |
| **Limits / assist** | [`phases/limits.md`](phases/limits.md) |
| **What not to redo** | [`shipped/README.md`](shipped/README.md) |
| **How subsystems wire** | [`systems/README.md`](systems/README.md), [`systems/core/`](systems/core/), [`systems/cli/`](systems/cli/) |
| **Agent guides** | [`agents/README.md`](agents/README.md) |

**Engine truth:** domain logic in **`packages/core`** (`@zamdevio/gform-core`). CLI is a thin commander host in **`packages/cli`** (interactive `--ask` UI lives here).

**Scratch:** **`maintainer/temp/`** (gitignored — never commit).
