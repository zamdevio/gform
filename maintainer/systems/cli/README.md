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
| Args | `commander` |
| Colors | `chalk` + `shared/style.ts` |
| Logger | `shared/logger/` — `[gform] [info] …` |
| Emit | `shared/run/render-run-event.ts` → `createCliRunEmitter` |
| Listing | `shared/listing/` |
| Run flags | `shared/run-options.ts` |
| Help / banner | `shared/{help,banner,ansi}.ts` |
| Prompts | `@inquirer/prompts` |
| Build | `tsup` → `dist/cli.js` |

## Global output flags

| Flag | Role |
|------|------|
| `-q, --quiet` | Hide info/tip/notice |
| `-s, --silent` | Hide info/warn; errors remain |
| `-j, --json` | Machine mode (human logs off) |
| `--json-pretty` | Default `true` (`-jp` via aliases preprocess) |
| `--no-log-channel` | Drop `[info]` tags (`-nlc` via preprocess) |
| `--no-log-prefix` | Drop `[gform]` (`-nlp` via preprocess) |
| `-d, --debug` | Debug channel + core debug bridge |
| `--no-color` | Plain text (`-ncl` via preprocess) |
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

Workflows + Examples — [`phases/aliases.md`](../../phases/aliases.md): root appendix + per-command copy-paste argv.

## Command map

| CLI | Core |
|-----|------|
| `list` / `init` / `add` / `rename` / `edit` / `verify` / `inspect` | library + inspect + init |
| `run` (+ list/show/last) | `runFormBatch` / artifacts |
| `policies` | `listPolicies` |
| `auth` (create/activate/list/verify/…) | auth profiles + browser login |
| `browsers` (list/check/default/setup) | targets + preferred launch id |
| `doctor` | `collectDoctorReport` (+ optional `--auth` / `--browser`) |
| `clean` / `delete` | clean* / delete* |

## Related

- [`phases/logger.md`](../../phases/logger.md) · [`phases/aliases.md`](../../phases/aliases.md)
- [`phases/refactor.md`](../../phases/refactor.md) Wave C/D
- [`../core/README.md`](../core/README.md)
