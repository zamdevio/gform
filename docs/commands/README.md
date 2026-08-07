# commands

CLI command reference for **gform**. Each page covers workflows, flags, and gotchas — not only option dumps.

Narrative guides: [docs index](../README.md) · [guide](../guide.md) · [concepts](../concepts.md)

| command | page | summary |
|---|---|---|
| `run` | [run.md](./run.md) | execute forms, repeat batches, browse artifacts |
| `init` | [init.md](./init.md) | scaffold YAML from a Google Form URL |
| `add` | [add.md](./add.md) | install YAML into the library |
| `edit` | [edit.md](./edit.md) | editor or `--ask` REPL |
| `verify` | [verify.md](./verify.md) | Zod schema check (+ `--check`) |
| `inspect` | [inspect.md](./inspect.md) | public metadata + risk flags |
| `show` | [show.md](./show.md) | resolved form config (options, pools, steps) |
| `list` | [list.md](./list.md) | resolvable forms on the search path |
| `auth` | [auth.md](./auth.md) | Google session profiles (CLI) |
| `browsers` | [browsers.md](./browsers.md) | discover, check, default, setup |
| `doctor` | [doctor.md](./doctor.md) | host health check |
| `policies` | [policies.md](./policies.md) | named run presets |
| `clean` | [clean.md](./clean.md) | purge artifacts, history, auth |
| `delete` | [delete.md](./delete.md) | remove library forms (see also `run delete`) |
| `restore` | [restore.md](./restore.md) | recover YAML from artifact snapshot |
| `rename` | [rename.md](./rename.md) | rename library + cwd twin |
| `version` | [version.md](./version.md) | CLI version and update check |
| `help` | [help.md](./help.md) | command help, globals, doc links |

## quick start

```bash
gform init '<url>' -n contact
gform edit contact --ask
gform inspect contact
gform verify contact --check
gform run contact --policy demo
gform run last
```

## topic guides

| topic | page |
|---|---|
| install | [install.md](../install.md) |
| day-to-day usage | [guide.md](../guide.md) |
| concepts | [concepts.md](../concepts.md) |
| inspect & verify | [inspect-verify.md](../inspect-verify.md) |
| paths and library | [portable.md](../portable.md) |
| run artifacts | [artifacts.md](../artifacts.md) |
| repeat and pools | [repeat.md](../repeat.md) |
| file uploads | [file-uploads.md](../file-uploads.md) |
| run presets | [policies.md](../policies.md) |
| auth sessions | [auth.md](../auth.md) |
| browsers | [browsers.md](../browsers.md) |
| doctor | [doctor.md](../doctor.md) |
| soft vs hard walls | [limitations.md](../limitations.md) |
| reliability roadmap | [roadmap.md](../roadmap.md) |

## aliases

Short forms expand before parse. Long names improve discoverability; aliases support muscle memory.

| Alias | Canonical |
|-------|-----------|
| `ls` | `list` |
| `sh` | `show` |
| `insp` | `inspect` |
| `ver` | `verify` |
| `rm` | `delete` |
| `br` | `browsers` |
| `rs` | `restore` |
| `pol` | `policies` |
| `ren` | `rename` |
| `run ls` / `run sh` / `run rm` | `run list` / `show` / `delete` |
| `auth ls` / `sh` / `rm` / `ver` / `cre` / `act` | auth subcommands |
| `br ls` / `chk` / `def` / `set` | browsers subcommands |
| `clean art` / `clean hist` | `clean artifacts` / `history` |

No short alias: `init`, `add`, `edit`, `clean`, `run`, `auth`, `help`, `doctor`, `version` (use `-V`).

Globals and multi-char flags (`-jp`, `-ncl`, `-nl`, `-d`, …): [help.md](./help.md).
