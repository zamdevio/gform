# Phase: Platform parity (data home + host behavior)

> **Status:** **In progress / core-paths companion** — scheduled with refactor **Wave E–F** (`paths/home.ts`), **not** as a product interrupt ahead of parse follow-ons / export.  
> Public surface: [`docs/platform.md`](../../docs/platform.md) · systems: [`../systems/core/paths.md`](../systems/core/paths.md) · CI: [`ci.md`](ci.md) · refactor: [`refactor.md`](refactor.md).

**Goal:** Same **internal behavior** and **tool output contracts** on Linux, macOS, Windows, and WSL — host-specific only where the OS forces it (default data-home path, browser discovery, display).

**Why:** Fresh installs with no `GFORM_HOME` used a Linux/XDG-shaped fallback everywhere. Native defaults make macOS/Windows idiomatic without changing commands, reasons, or artifact layout.

**Owner:** core (`packages/core/src/paths/home.ts` + `system/host.ts`). CLI must not fork defaults.

**Not this phase:** CAPTCHA bypass; prefer-ask; full adapter extraction (Wave E–F still owns impure→adapter migration). Do not move WSL data into the Windows profile.

---

## Scheduling (locked)

| Slice | Role |
|-------|------|
| **Product Next** | Parse follow-ons / Wave D JSON / export — see [`active-phase.md`](active-phase.md) |
| **This phase** | Core cleanup / refactor **paths** companion — before or with Wave F §1 |
| **P3** | Waits on [`ci.md`](ci.md) OS matrix |
| **P2** | Optional migration notice — after P1; drafted |

Do **not** reorder prefer-ask behind this. Platform may land in parallel as core-paths work.

---

## Target defaults (no env)

| Host | Default `GFORM_HOME` |
|------|----------------------|
| Linux | `~/.local/share/gform` |
| WSL | same — **Linux** `homedir()`, never Windows profile |
| macOS | `~/Library/Application Support/gform` |
| Windows | `%LOCALAPPDATA%\gform` (else `~/AppData/Local/gform`) |

**Precedence:** `GFORM_HOME` → `XDG_DATA_HOME/gform` → native default.

---

## Waves

### P0 — Spec + tests for precedence ✅

- Unit-test `resolveGformHome()` with injectable env / host / userHome.
- WSL rule documented: data home ≠ `hostHome()`.

### P1 — Native default homes ✅ / shipping

- OS branch in `resolveGformHome` / `getGformHome`.
- Update systems + user docs in the same change.

### P2 — Migration notice (optional, drafted)

- If old XDG-shaped dir exists on macOS/Windows and native dir empty → one-time notice (no silent move).

### P3 — Parity smoke with CI (after ci.md)

- Matrix path smoke; unset vs set `GFORM_HOME`.

### P4 — Docs polish

- Keep examples on `<form>` + `$GFORM_HOME`.

---

## Non-goals

- Auto-deleting old `~/.local/share/gform` on macOS/Windows.  
- Writing WSL library/artifacts into `%USERPROFILE%`.  
- OS-specific reason codes for the same failure class.  
- Forking path logic into `packages/cli`.

---

## Implementation notes

- `resolveGformHome({ env, userHome, host })` for tests; `getGformHome()` for production.  
- `hostHome()` is for **browser discovery** under WSL — never for data home.  
- Wave F later swaps `process.env` / `homedir` for adapters; keep behavior identical.
