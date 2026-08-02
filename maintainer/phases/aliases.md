# Phase: CLI command + flag aliases

> **Shipped** — `packages/cli/src/argv/` (`preprocessArgv` + help injection). Canonical is **`verify` only** (no `validate`). Short is **`ver`** (not `val`).

**Goal:** One canonical name per command; positional + short-flag aliases from a single argv map. Help shows `ls, list` / `ver, verify` / `br, browsers` — never two full names for the same job.

**Help styling:** short + comma are **dim**; canonical name is **bold green**. Multi-char globals inject into Options (`-jp, --json-pretty`).

---

## Canonical: `verify` only

| Canonical | Short alias | Not used |
|-----------|-------------|----------|
| **`verify`** | `ver` | ~~`validate`~~ · ~~`val`~~ |

---

## Positional command aliases

### Top-level

| Alias | Canonical |
|-------|-----------|
| `ls` | `list` |
| `rm` | `delete` |
| `ver` | `verify` |
| `insp` | `inspect` |
| `pol` | `policies` |
| `ren` | `rename` |
| `br` | `browsers` |

Silent backcompat (not in help): `browser` → `browsers`.

No alias: `init`, `add`, `edit`, `clean`, `run`, `auth`, `help`, `doctor`.

### Group subcommands

| Parent | Alias | Canonical |
|--------|-------|-----------|
| `run` | `ls` | `list` |
| `run` | `sh` | `show` |

---

## Global flag aliases

| Short | Long | Notes |
|-------|------|-------|
| `-j` | `--json` | Commander root |
| `-jp` | `--json-pretty <bool>` | bare `-jp` → `true` |
| `-q` | `--quiet` | Commander root |
| `-s` | `--silent` | Commander root |
| `-ncl` | `--no-color` | preprocess (keep `-ncl`, not `-nc`) |
| `-nlc` | `--no-log-channel` | preprocess |
| `-nlp` | `--no-log-prefix` | preprocess |
| `-d` | `--debug` | **global only** — run reads `getCliRunOptions().debug` |
| `-T` | `--top` | Commander root |
| `-F` | `--full` | Commander root |
| `-fd` | `--forms-dir` | shared |
| `-y` | `--yes` | clean / delete / auth delete |

---

## Per-command flag aliases

| Command | Short | Long |
|---------|-------|------|
| `run` | `-P` | `--policy` |
| `run` | `-r` | `--repeat` |
| `run` | `-C` | `--concurrency` |
| `run` | `-A` | `--auth` |
| `run` | `-D` | `--delay` |
| `run` | `-pr` | `--profile` |
| `run` | `-vm` | `--variant-mode` |
| `run` | `-sd` | `--skip-duplicates` |
| `run` | `-si` | `--skip-inspect` |
| `run` | `-na` | `--no-assist` |
| `init` | `-n` | `--name` |
| `init` | `-o` | `--out` |
| `init` / `add` / `rename` | `-f` | `--force` (scoped, not global) |

Leave long-only: `--headed` / `--headless` / `--once` / `--strict` / `--trace` / `--pw-trace` / `--continue-on-error` / doctor `--auth`/`--browser`.

---

## Implementation

1. `packages/cli/src/argv/{commandAliases,flagAliases,inject-help,index}.ts` + `preprocessArgv`.
2. Help injection: commands + Options shorts; column realign after inject.
3. `setArgvSnapshot` so `argvHas('--long')` sees expanded shorts.
4. Vitest: `argv/__tests__/preprocess.test.ts`.

---

## Locked

- **One name:** `verify` (not validate); short **`ver`**.
- **Browsers:** `br` (+ silent `browser`); never `browser, browsers` in help.
- **Unix:** `ls`→`list`, `rm`→`delete`.
- **Color:** `-ncl` (not `-nc`).
- **Debug:** global `-d` only.
