# CLI command + flag aliases

One canonical name per command; positional + short-flag aliases from a single argv map under `packages/cli/src/argv/`.

**Help:** `ls, list` / `ver, verify` / `br, browsers` — never two full names. Short + comma are **dim**; canonical is **bold green**. Multi-char globals inject into Options (`-jp, --json-pretty`).

**Canonical verify:** `verify` only (not `validate`); short is **`ver`** (not `val`).

---

## Positional

### Top-level

| Alias | Canonical |
|-------|-----------|
| `ls` | `list` |
| `sh` | `show` (form config; artifacts stay `run sh` → `run show`) |
| `rm` | `delete` |
| `ver` | `verify` |
| `insp` | `inspect` |
| `pol` | `policies` |
| `ren` | `rename` |
| `br` | `browsers` |
| `rs` | `restore` |

No alias: `init`, `add`, `edit`, `clean`, `run`, `auth`, `help`, `doctor`.

### Group subcommands

| Parent | Alias | Canonical |
|--------|-------|-----------|
| `run` | `ls` | `list` |
| `run` | `sh` | `show` |
| `run` | `rm` | `delete` |
| `browsers` | `ls` | `list` |
| `auth` | `ls` | `list` |

---

## Global flags

| Short | Long | Notes |
|-------|------|-------|
| `-j` | `--json` | Commander root |
| `-jp` | `--json-pretty <bool>` | bare `-jp` → `true` |
| `-q` | `--quiet` | Commander root |
| `-s` | `--silent` | Commander root |
| `-ncl` | `--no-color` | preprocess (not `-nc`) |
| `-nlc` | `--no-log-channel` | preprocess |
| `-nlp` | `--no-log-prefix` | preprocess |
| `-d` | `--debug` | **global only** — run reads `getCliRunOptions().debug` |
| `-T` | `--top` | Commander root |
| `-F` | `--full` | Commander root |
| `-fd` | `--forms-dir` | shared |
| `-y` | `--yes` | clean / delete / auth delete |

`-V` is **not** a Commander global option — argv rewrites bare `-V` → `gform version` (see `preprocessArgv`). There is no `--version`.

---

## Per-command flags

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
| `run` | `-ko` | `--keep-open` |
| `run` | `-nl` | `--no-live` |
| `init` | `-n` | `--name` |
| `init` | `-o` | `--out` |
| `init` / `add` / `rename` / `restore` | `-f` | `--force` (scoped, not global) |
| `restore` | `-a` | `--save-as` |
| `restore` | `-o` | `--out` |

Leave long-only: `--headed` / `--headless` / `--once` / `--strict` / `--trace` / `--pw-trace` / `--continue-on-error` / `--no-live` / doctor `--auth`/`--browser`.

---

## Implementation

| Piece | Path |
|-------|------|
| Positional maps | `argv/commandAliases.ts` |
| Flag maps | `argv/flagAliases.ts` |
| Preprocess | `argv/index.ts` → `preprocessArgv` |
| Help inject | `argv/inject-help.ts` |
| Argv snapshot | `shared/helpers.ts` → `setArgvSnapshot` (so `argvHas('--long')` sees expanded shorts) |
| Tests | `argv/__tests__/preprocess.test.ts` |

Wired in `runCli` before `program.parseAsync`.

## Locked

- **One name:** `verify`; short **`ver`**.
- **Browsers:** `br` (+ silent `browser`); never `browser, browsers` in help.
- **Unix:** `ls`→`list`, `rm`→`delete`.
- **Color:** `-ncl` (not `-nc`).
- **Debug:** global `-d` only.
