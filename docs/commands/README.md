# commands

CLI command reference for gform. Each page covers practical workflows, flags, and gotchas.

For narrative guides (paths, auth sessions, artifacts), see the [docs index](../README.md).

| command | page | summary |
|---|---|---|
| `run` | [run.md](./run.md) | execute forms, repeat batches, browse artifacts |
| `init` | [init.md](./init.md) | scaffold YAML from a Google Form URL |
| `add` | [add.md](./add.md) | install YAML into the library |
| `edit` | [edit.md](./edit.md) | editor or `--ask` REPL |
| `verify` | [verify.md](./verify.md) | Zod schema check |
| `inspect` | [inspect.md](./inspect.md) | public metadata + risk flags |
| `show` | [show.md](./show.md) | resolved form config (options, pools, steps) |
| `list` | [list.md](./list.md) | resolvable forms on the search path |
| `auth` | [auth.md](./auth.md) | Google session profiles (CLI) |
| `browsers` | [browsers.md](./browsers.md) | discover, check, default, setup |
| `doctor` | [doctor.md](./doctor.md) | host health check |
| `policies` | [policies.md](./policies.md) | named run presets |
| `clean` | [clean.md](./clean.md) | purge artifacts, history, auth |
| `delete` | [delete.md](./delete.md) | remove library forms (see also `run delete` for artifacts) |
| `restore` | [restore.md](./restore.md) | recover YAML from artifact snapshot |
| `rename` | [rename.md](./rename.md) | rename library + cwd twin |
| `version` | [version.md](./version.md) | CLI version and update check |
| `help` | [help.md](./help.md) | command help and doc links |

## quick start

```bash
gform init '<url>' -n contact
gform edit contact --ask
gform verify contact
gform run contact --policy demo
```

## topic guides

| topic | page |
|---|---|
| day-to-day usage | [guide.md](../guide.md) |
| paths and library | [portable.md](../portable.md) |
| run artifacts | [artifacts.md](../artifacts.md) |
| repeat and pools | [repeat.md](../repeat.md) |
| run presets (detail) | [policies.md](../policies.md) |
| auth sessions (detail) | [auth.md](../auth.md) |
| browsers (detail) | [browsers.md](../browsers.md) |
| doctor (detail) | [doctor.md](../doctor.md) |
| soft vs hard walls | [limitations.md](../limitations.md) |

## aliases

Short forms expand before parse: `ls` (list), `rm` (delete), `ver` (verify), `br` (browsers), `rs` (restore), `run ls` (run list), `run sh` (run show). See [help.md](./help.md).
