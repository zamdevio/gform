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
| `v` | `view` (form config; artifacts stay `run v` → `run view`) |
| `rm` | `delete` |
| `ver` | `verify` |
| `insp` | `inspect` |
| `pol` | `policies` |
| `ren` | `rename` |
| `br` | `browsers` |
| `rs` | `restore` |

No alias: `init`, `add`, `edit`, `clean`, `run`, `auth`, `help`, `doctor`, `version` (use `-V`).

### Group subcommands

| Parent | Alias | Canonical |
|--------|-------|-----------|
| `run` | `ls` | `list` |
| `run` | `v` | `view` |
| `run` | `rm` | `delete` |
| `browsers` | `ls` | `list` |
| `browsers` | `chk` | `check` |
| `browsers` | `def` | `default` |
| `browsers` | `set` | `setup` |
| `auth` | `ls` | `list` |
| `auth` | `v` | `view` |
| `auth` | `rm` | `delete` |
| `auth` | `ver` | `verify` |
| `auth` | `cre` | `create` |
| `auth` | `act` | `activate` |
| `clean` | `art` | `artifacts` |
| `clean` | `hist` | `history` |
| `files` | `ls` | `list` |
| `files` | `v` | `view` |
| `files` | `rm` | `delete` |

`clean auth` / `clean all` stay full words (short enough; `auth` would clash with the top-level mental model).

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
| `-nb` | `--no-banner` | skip command box (+ help header) |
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
| `run` | `-H` | `--headed` |
| `run` | `-pa` | `--prefer-ask` |
| `run` | `-ko` | `--keep-open` |
| `run` | `-nl` | `--no-live` |
| `run delete` | `-f` | `--force` (live/stale override) |
| `init` | `-n` | `--name` |
| `init` | `-o` | `--out` |
| `init` / `add` / `rename` / `restore` / `browsers setup` / `clean artifacts\|all` / `files add` | `-f` | `--force` (scoped, not global) |
| `files add` | `-a` | `--as` (library basename) |
| `restore` | `-a` | `--save-as` |
| `restore` | `-o` | `--out` |
| `edit` | `-ak` | `--ask` |
| `edit` | `-e` | `--editor` |
| `edit` | `-p` | `--print` |
| `auth create` | `-u` | `--url` |
| `auth create` | `-o` | `--open` |
| `doctor` | `-A` | `--auth` |
| `doctor` | `-B` | `--browser` |

Leave long-only: `--once` / `--strict` / `--trace` / `--pw-trace` / `--continue-on-error` / `--default-browser` / `--clear` / `--pick` / `--print-only` / version `--check` / `--reset`.

`-pa` / `-ko` need headed mode (`--headed` / `-H`, or a headed policy). Headless → warn and ignore for that run.

---

## Implementation

| Piece | Path |
|-------|------|
| Positional maps | `argv/commandAliases.ts` (+ `shared/constants/argv.ts`) |
| Flag maps | `argv/flagAliases.ts` (+ constants) |
| Preprocess | `argv/index.ts` → `preprocessArgv` |
| Help inject | `argv/inject-help.ts` |
| Argv snapshot | `shared/helpers.ts` → `setArgvSnapshot` (so `argvHas('--long')` sees expanded shorts) |
| Tests | `argv/__tests__/preprocess.test.ts` |

Wired in `runCli` before `program.parseAsync`.

## Locked

- **One name:** `verify`; short **`ver`**.
- **Browsers:** `br` (+ silent `browser`); never `browser, browsers` in help.
- **Unix:** `ls`→`list`, `rm`→`delete`, `v`→`view`.
- **Auth:** same unix shorts + `cre`/`act`.
- **Color:** `-ncl` (not `-nc`).
- **Debug:** global `-d` only.
- **Edit ask:** `-ak` (not `-a` — that is restore `--save-as` value short).
