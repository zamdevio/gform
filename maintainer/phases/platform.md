# Phase: Platform parity (data home + host behavior)

> **Status:** **Draft** — plan only. Do **not** one-shot with purity waves. Public user surface today: [`docs/platform.md`](../../docs/platform.md) · systems map: [`../systems/core/paths.md`](../systems/core/paths.md) · related CI: [`ci.md`](ci.md).

**Goal:** Same **internal behavior** and **tool output contracts** on Linux, macOS, Windows, and WSL — host-specific only where the OS forces it (default data-home path, browser discovery, display).

**Why:** Fresh installs with no `GFORM_HOME` always fall back to the Linux/XDG-shaped `~/.local/share/gform` via `getGformHome()` — including on macOS/Windows. That works, but it is not idiomatic and makes “works the same everywhere” harder to explain and test. Browser/WSL handling is already host-aware; path defaults are not.

**Owner:** core (`packages/core/src/paths/home.ts` + `system/host.ts`). CLI must not fork defaults.

**Not this phase:** CAPTCHA bypass; changing artifact/reason schemas; prefer-ask; full purity Wave I. Do not move data into the Windows profile from WSL.

---

## Problem statement

1. **Default home is XDG-shaped on all OS** when `GFORM_HOME` / `XDG_DATA_HOME` unset.  
2. Contributors can accidentally assume POSIX paths in new code.  
3. Without an OS matrix + path smoke, regressions stay Linux-biased.  
4. Users need a clear override story (`GFORM_HOME`) that stays stable when native defaults ship.

---

## Shipped today (do not regress)

| Piece | Behavior |
|-------|----------|
| Env precedence | `GFORM_HOME` → `XDG_DATA_HOME/gform` → `~/.local/share/gform` |
| Layout under home | `forms/`, `artifacts/`, `auth/`, `browsers/`, `cache/`, `state/`, `history.jsonl` |
| WSL host detect | `detectHost()` → `wsl`; browser ready vs found |
| WSL data home | Linux distro home (not `/mnt/c/Users/…`) |
| Tests | Inject `GFORM_HOME` temp dirs |

Code truth: `packages/core/src/paths/home.ts`, `packages/core/src/system/host.ts`.

---

## Target defaults (no env)

| Host | Default `GFORM_HOME` |
|------|----------------------|
| Linux | `~/.local/share/gform` (unchanged) |
| WSL | same as Linux — **Linux** `homedir()`, never Windows profile |
| macOS | `~/Library/Application Support/gform` |
| Windows | `%LOCALAPPDATA%\gform` (fallback: `join(homedir(), 'AppData', 'Local', 'gform')`) |

**Precedence after change (must keep):**

1. `GFORM_HOME` (always wins)  
2. `XDG_DATA_HOME/gform` if set (honor on all Unix-like, including macOS if user set it)  
3. Native OS default from table above  

---

## Scope (ordered waves)

### P0 — Spec + tests for current behavior

- Unit-test `getGformHome()` with env matrix (set/unset `GFORM_HOME`, `XDG_DATA_HOME`) without relying on real OS home.  
- Document WSL rule in systems + phase (this file).  
- Keep public [`docs/platform.md`](../../docs/platform.md) honest about “XDG fallback today.”

**Acceptance:** tests lock today’s precedence; no behavior change yet.

### P1 — Native default homes

- Implement OS branch in `getGformHome()` / small helper (prefer `detectHost()` or `process.platform` carefully — WSL must stay Linux path).  
- Unit tests for macOS / Windows / linux / wsl default **with env cleared** (mock host or inject platform).  
- Doctor / debug line still prints resolved home.  
- Update [`../systems/core/paths.md`](../systems/core/paths.md) + [`docs/platform.md`](../../docs/platform.md) + [`docs/portable.md`](../../docs/portable.md) in the **same** PR.

**Acceptance:**  
- Linux/WSL default unchanged.  
- macOS/Windows default = native dirs when env unset.  
- `GFORM_HOME` override identical on all hosts.

### P2 — Migration notice (optional, small)

- If old XDG-shaped dir exists on macOS/Windows **and** new native dir is empty, log a one-time **notice** (not auto-move unless we explicitly choose copy).  
- Prefer notice + docs over silent migration in v1.

**Acceptance:** no data loss; notice is actionable; CI unaffected.

### P3 — Parity smoke with CI

- Fold into [`ci.md`](ci.md) matrix: build/test on ubuntu/macOS/windows.  
- Cheap smoke: unset vs set `GFORM_HOME`, assert `getGformHome()` / doctor home field.  
- No live Google Forms required.

**Acceptance:** matrix green; path tests not Linux-only.

### P4 — Output / docs polish

- Examples use `<form>` + `$GFORM_HOME` (already).  
- Confirm JSON (`-j`) unaffected by path strings (absolute paths may differ — that’s OK).  
- Contributor checklist stays in systems paths + this phase.

---

## Non-goals

- Auto-deleting `~/.local/share/gform` on macOS/Windows.  
- Writing WSL library/artifacts into `%USERPROFILE%`.  
- OS-specific reason codes for the same failure class.  
- Forking path logic into `packages/cli`.  
- Requiring users to set `GFORM_HOME` for normal use after P1.

---

## Implementation notes

- Keep `node:path` `join` / `resolve` everywhere — no string `/` concatenation for homes.  
- `hostHome()` today prefers Windows profile **for browser discovery under WSL** — do **not** reuse that for `getGformHome()`. Data home ≠ browser search root.  
- Refactor later: home resolution behind env adapter ([`refactor.md`](refactor.md) / runtime) — P1 can stay impure `process.env` like today if tests cover it.  
- Coordinate with [`ci.md`](ci.md) so P3 is not a surprise.

---

## Observability

- `gform doctor` already surfaces home + writable — keep accurate after P1.  
- `-d` / debug already logs `GFORM_HOME=…` from CLI — verify still true.  
- Optional notice when migration candidate detected (P2).

---

## Test plan

| Layer | What |
|-------|------|
| Unit | Env precedence; per-host default with mocked host/platform |
| Unit | WSL default ≠ `wslWindowsUserHome()` |
| Integration (optional) | `ensureGformLayout` under temp `GFORM_HOME` on CI matrix |
| Docs | platform + portable updated in same change as P1 |

---

## Docs impact

| Audience | Doc |
|----------|-----|
| Users | `docs/platform.md`, `docs/portable.md`, `docs/install.md` |
| Maintainers | this phase · `systems/core/paths.md` · `active-phase.md` pointer |
| CI | `phases/ci.md` link from P3 |

No `maintainer/` links inside published VitePress copy.

---

## Security / auth

- Do not relocate auth `storage.json` without user action.  
- Migration notice must not print cookie/email contents.  
- `GFORM_HOME` on shared machines remains the user’s responsibility.

---

## Scheduling

- **Drafted** — parallel-OK with prefer-ask / debug **only** if scoped to P0 tests.  
- **P1** best after or with [`ci.md`](ci.md) interest so macOS/Windows defaults get matrix coverage quickly.  
- Do not block prefer-ask on this phase.
