# Phase: CLI command + flag aliases

> **Draft — no implementation yet** (except: dual `verify|validate` already removed — canonical is **`verify` only**). Ship the argv map with or after [`logger.md`](logger.md).

**Goal:** One canonical name per command; positional + short-flag aliases from a single argv map. Help shows `ls, list` / later `val, verify` — never two full names for the same job.

**Learned from `i18nprune -h`:** shorts on root options + preprocess; Commands rows show `val, validate` via injection (they picked **one** canonical and one short).

---

## Canonical: `verify` only

| Canonical | Short alias (later) | Not used |
|-----------|---------------------|----------|
| **`verify`** | `val` | ~~`validate`~~ — removed; do not re-add as a second full name |

One command to remember. Short `val` expands to `verify` in `preprocessArgv` when the aliases phase ships.

---

## Positional command aliases

### Top-level

| Alias | Canonical |
|-------|-----------|
| `ls` | `list` |
| `rm` | `delete` |
| `val` | `verify` *(later)* |
| `insp` | `inspect` *(optional)* |
| `pol` | `policies` *(optional)* |
| `ren` | `rename` *(optional)* |

No alias: `init`, `add`, `edit`, `clean`, `run`, `auth`, `help`.

### Group subcommands

| Parent | Alias | Canonical |
|--------|-------|-----------|
| `run` | `ls` | `list` |
| `run` | `sh` | `show` *(optional)* |

---

## Global flag aliases

| Short | Long | Ship with |
|-------|------|-----------|
| `-j` | `--json` | logger / Wave D |
| `-jp` | `--json-pretty <bool>` | default `"true"` — **preprocess** (Commander forbids multi-char `-jp`) |
| `-q` | `--quiet` | root option now |
| `-s` | `--silent` | root option now |
| `-ncl` | `--no-color` | **preprocess** (long registered now) |
| `-nlc` | `--no-log-channel` | **preprocess** |
| `-nlp` | `--no-log-prefix` | **preprocess** |
| `-d` | `--debug` | root option now |
| `-j` | `--json` | root option now |

---

## Per-command flag aliases

| Command | Short | Long |
|---------|-------|------|
| `run` | `-P` | `--policy` |
| `run` | `-r` | `--repeat` |
| `run` | `-C` | `--concurrency` |
| `run` | `-A` | `--auth` |
| shared | `-fd` | `--forms-dir` |
| `clean` / `delete` | `-y` | `--yes` |

---

## Implementation sketch (later)

1. `packages/cli/src/argv/{flagAliases,index}.ts` + `preprocessArgv`.
2. Help injection for `val, verify` / `ls, list` / `rm, delete`.
3. Vitest coverage; user docs tip when shipped.

---

## Locked

- **One name:** `verify` (not validate).
- **Short later:** `val` → `verify`.
- **Unix:** `ls`→`list`, `rm`→`delete`.
