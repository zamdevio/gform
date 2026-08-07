# Phase: GitHub Actions CI (multi-OS)

> **Draft — add when purity gates are stable** (typecheck/test/knip/madge already local). Runtime-agnostic means **ubuntu + macos + windows**, not “Linux only.”

**Goal:** CI for gform’s surface (no turbo/parity unless we grow them).

---

## Proposed jobs

| Job | OS | What |
|-----|-----|------|
| `scope` | ubuntu | path filters (docs-only vs product) — optional v1 |
| `typecheck` | ubuntu | `pnpm typecheck` (+ knip/madge cheap gates) |
| `build` | **matrix:** ubuntu, macos, windows | `pnpm build` |
| `test` | **matrix:** ubuntu, macos, windows | `pnpm test` (Playwright: install browsers on matrix or cache) |

**v1 minimum:** typecheck (ubuntu) → build+test matrix (3 OS), `fail-fast: false`, pnpm + Node 20.

**Improvements over blind copy:** skip turbo until monorepo needs it; docs-only path filter if `apps/docs` changes alone; Playwright browser install step explicit; Windows path/`GFORM_HOME` smoke if cheap.

---

## Runtime-agnostic note

- Core purity (adapters, no `process` in domain) is separate from **OS matrix** — both required.
- Prefer `node:path` / `path.join`; avoid POSIX-only assumptions in paths/home and library FS.
- Soft-wall TTY assist is Linux/mac/Windows TTY-dependent — document; CI stays non-interactive (`--no-assist`).
- Path / `GFORM_HOME` defaults: see [`platform.md`](platform.md) (native homes + matrix smoke). Coordinate P3 path smoke with this CI matrix.

---

## Non-goals (v1)

- Extra parity suite / artifact upload DAG unless pain shows up.
- Publishing/release workflow (separate later).
