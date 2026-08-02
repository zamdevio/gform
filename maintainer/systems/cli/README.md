# CLI host (`packages/cli`)

Thin Commander host — argv, colored help, banners, `--ask` UI, channel logger, primary listings. Domain logic stays in `@zamdevio/gform-core`.

| Doc | Covers |
|-----|--------|
| [`emit.md`](emit.md) | `RunEmitter` → CLI logger |
| [`listing.md`](listing.md) | Primary list payload + `-T`/`-F` policy |
| [`auth.md`](auth.md) | Multi-profile Google sessions |
| [`browsers.md`](browsers.md) | Launch targets, default, check/probe |
| [`doctor.md`](doctor.md) | Host health (`doctor` / `--auth` / `--browser`) |

## Stack

| Piece | Path |
|-------|------|
| Args | `commander` + `argv/preprocessArgv` (aliases) |
| Colors | `chalk` + `shared/style.ts` |
| Logger | `shared/logger/` — `[gform] [info] …` |
| Emit | `shared/run/render-run-event.ts` → `createCliRunEmitter` |
| Listing | `shared/listing/` |
| Run flags | `shared/run-options.ts` |
| Help / banner | `shared/{help,banner,ansi}.ts` (+ alias injection) |
| Prompts | `@inquirer/prompts` |
| Build | `tsup` → `dist/cli.js` |

## Command / flag aliases

Single argv map — [`phases/aliases.md`](../../phases/aliases.md). Help shows `ls, list` / `ver, verify` / `br, browsers` (never two full names). Shorts are dim; canonical bold green.

| Short | Expands to |
|-------|------------|
| `ls` / `rm` / `ver` / `br` | `list` / `delete` / `verify` / `browsers` |
| `run ls` / `run sh` | `run list` / `run show` |
| `-jp` / `-ncl` / `-nlc` / `-nlp` | `--json-pretty` / `--no-color` / `--no-log-channel` / `--no-log-prefix` |
| `run -P` / `-r` / `-C` / `-A` / `-D` / `-pr` / `-vm` / `-sd` / `-si` / `-na` | policy / repeat / concurrency / auth / delay / profile / variant-mode / skip-duplicates / skip-inspect / no-assist |
| `init -n` / `-o` / `-f` | name / out / force (`-f` also on add/rename) |

## Global output flags

| Flag | Role |
|------|------|
| `-q, --quiet` | Hide info/tip/notice |
| `-s, --silent` | Hide info/warn; errors remain |
| `-j, --json` | Machine mode (human logs off) |
| `--json-pretty` / `-jp` | Default `true` |
| `--no-log-channel` / `-nlc` | Drop `[info]` tags |
| `--no-log-prefix` / `-nlp` | Drop `[gform]` |
| `-d, --debug` | Debug channel + core debug bridge |
| `--no-color` / `-ncl` | Plain text |
| `-T, --top <n>` | List limit (default 10) |
| `-F, --full` | Full lists |

## Color tokens

| Token | Color | Use |
|-------|-------|-----|
| `accent` | cyan | flags, usage; log prefix name |
| `ok` | green | success; `[info]` tag |
| `warn` | yellow | warnings; `[notice]`/`[warn]` |
| `err` | red | errors |
| `dim` | dim | descriptions, box borders, `[` `]` |
| `magenta` | magenta | section headers; `[debug]` |
| `tip` | `#FF8C00` | tips |
| `white` | white | primary values |

## Banner

One box per real command path (e.g. `gform run list`); skipped for help / root help / silent / json. See [`emit.md`](emit.md).

## Help polish (planned)

Workflows + Examples appendix — root + per-command copy-paste argv (optional follow-up).

## Command map

| CLI | Core |
|-----|------|
| `list` (`ls`) / `init` / `add` / `rename` (`ren`) / `edit` / `verify` (`ver`) / `inspect` (`insp`) | library + inspect + init |
| `run` (+ `list`/`ls`, `show`/`sh`, `last`) | `runFormBatch` / artifacts |
| `policies` (`pol`) | `listPolicies` |
| `auth` (create/activate/list/verify/…) | auth profiles + browser login |
| `browsers` (`br`) | targets + preferred launch id |
| `doctor` | `collectDoctorReport` (+ optional `--auth` / `--browser`) |
| `clean` / `delete` (`rm`) | clean* / delete* |

## Related

- [`phases/logger.md`](../../phases/logger.md) · [`phases/aliases.md`](../../phases/aliases.md) (shipped)
- [`phases/refactor.md`](../../phases/refactor.md) Wave C/D
- [`../core/README.md`](../core/README.md)
