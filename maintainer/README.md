# Maintainer directory

Contributor-only planning and systems maps. **`docs/`** is user-facing; **`maintainer/`** is not published.

---

## Layout

| Need | Where |
|------|--------|
| **What to build next** | [`phases/active-phase.md`](phases/active-phase.md) |
| **Public reliability roadmap** | [`../docs/roadmap.md`](../docs/roadmap.md) · issue briefs [`planning/reliability-issues.md`](planning/reliability-issues.md) |
| **Platform / data-home parity** | [`phases/platform.md`](phases/platform.md) · [`systems/core/paths.md`](systems/core/paths.md) · user [`../docs/platform.md`](../docs/platform.md) |
| **Form parse / fill** | [`shipped/core/parse.md`](shipped/core/parse.md) | **Shipped** (F0–F3); follow-ons for checkbox-grid / duration fixtures |
| **Form config / view / zip / file** | [`phases/policy.md`](phases/policy.md) | P0–**P3 shipped** (`file` content system) |
| **Prefer-ask (`-pa`)** | [`systems/cli/prefer-ask.md`](systems/cli/prefer-ask.md) | **Shipped** (PA0–PA1); optional PA2 not assumed |
| **Debug (`-d`)** | [`systems/core/debug.md`](systems/core/debug.md) | **Shipped** (D0–D1); `DBG` in `run.log` — no separate `debug.log` |
| **Export (library → disk)** | [`phases/export.md`](phases/export.md) | **Draft** — after prefer-ask if busy; `add` = import (no `import` cmd) |
| **Core refactor (waves)** | [`phases/refactor.md`](phases/refactor.md) |
| **Terminal protocols / live / timers** | [`phases/terminal.md`](phases/terminal.md) |
| **version + state cache** | [`phases/version.md`](phases/version.md) |
| **GitHub Actions (OS matrix)** | [`phases/ci.md`](phases/ci.md) |
| **What not to redo** | [`shipped/README.md`](shipped/README.md) |
| **How subsystems wire** | [`systems/README.md`](systems/README.md), [`systems/core/`](systems/core/), [`systems/cli/`](systems/cli/) (incl. [`aliases`](systems/cli/aliases.md), [`emit`](systems/cli/emit.md), [`walls`](systems/core/walls.md)) |
| **Agent guides** | [`agents/README.md`](agents/README.md) |

**Engine truth:** domain logic in **`packages/core`** (`@zamdevio/gform-core`). CLI is a thin commander host in **`packages/cli`** (interactive `--ask` UI lives here).

**Scratch:** **`maintainer/temp/`** (gitignored — never commit).
