# CLI host (`packages/cli`)

Thin Commander host — argv, colored help, banners, `--ask` UI, channel logger, primary listings. Domain logic stays in `@zamdevio/gform-core`.

| Doc | Covers |
|-----|--------|
| [`aliases.md`](aliases.md) | Positional + flag argv map (`preprocessArgv`) |
| [`prefer-ask.md`](prefer-ask.md) | `-pa` decision menus on run (shipped PA0–PA1) |
| [`emit.md`](emit.md) | `RunEmitter` → CLI logger |
| [`help.md`](help.md) | Workflows / Examples / Documentation appendix |
| [`listing.md`](listing.md) | Primary list payload + `-T`/`-F` policy |
| [`auth.md`](auth.md) | Multi-profile Google sessions |
| [`browsers.md`](browsers.md) | Launch targets, default, check/probe |
| [`doctor.md`](doctor.md) | Host health (`doctor` / `--auth` / `--browser`) |
| [`pick.md`](pick.md) | Shared TTY `pickOne` + form/artifact helpers |
| [`files`](../../phases/files.md) (phase) | `$GFORM_HOME/files` + `gform files` (parent help exit 0 like auth/br) |

## Stack

| Piece | Path |
|-------|------|
| Args | `commander` + `argv/preprocessArgv` ([`aliases.md`](aliases.md)) |
| Colors | `chalk` + `shared/style.ts` |
| Logger | `shared/logger/` — `[gform] [info] …` |
| Emit | `shared/run/render.ts` → `createCliRunEmitter` |
| Listing | `shared/listing/` |
| Run flags | `shared/run-options.ts` |
| Help / banner | `shared/{help,banner,ansi}.ts` + `help/command.ts` ([`help.md`](help.md)) |
| Prompts | `@inquirer/prompts` via `shared/prompt` + `shared/pick` |
| Build | `tsup` → `dist/cli.js` |

## Aliases (summary)

Full tables: [`aliases.md`](aliases.md). Help shows `ls, list` / `ver, verify` / `br, browsers` (never two full names). Shorts dim; canonical bold green.

## Global output flags

| Flag | Role |
|------|------|
| `-q, --quiet` | Hide info/tip/notice |
| `-s, --silent` | Hide info/warn; errors remain |
| `-j, --json` | Machine mode (human logs off) |
| `--json-pretty` / `-jp` | Default `true` |
| `--no-log-channel` / `-nlc` | Drop `[info]` tags |
| `--no-log-prefix` / `-nlp` | Drop `[gform]` |
| `--no-banner` / `-nb` | Skip command box (+ help header) |
| `-d, --debug` | Debug channel + core debug bridge (global only) |
| `--no-color` / `-ncl` | Plain text |
| `-T, --top <n>` | List limit (default 10) |
| `-F, --full` | Full lists |

## Color tokens

| Token | Color | Use |
|-------|-------|-----|
| `accent` | cyan | flags, usage; log prefix name; Examples binary |
| `ok` | green | success; `[info]` tag; Related terms |
| `warn` | yellow | warnings; `[notice]`/`[warn]` |
| `err` | red | errors |
| `dim` | dim | descriptions, box borders, `[` `]`; Examples flags |
| `magenta` | magenta | section headers; `[debug]` |
| `tip` | `#FF8C00` | tips |
| `white` | white | primary values; Examples subcommands/args |

## Banner

One box per real command path (e.g. `gform run list`); skipped for help / root help / silent / json / `--no-banner`. See [`emit.md`](emit.md).

## Help appendix

Shipped — [`help.md`](help.md).

## Command map

| CLI | Core |
|-----|------|
| `list` (`ls`) / `init` / `add` / `rename` (`ren`) / `edit` / `verify` (`ver`) / `inspect` (`insp`) | library + inspect + init |
| `run` (+ `list`/`ls`, `view`/`v`, `last`) | `runFormBatch` / artifacts |
| `policies` (`pol`) | `listPolicies` |
| `auth` (create/activate/list/verify/…) | auth profiles + browser login |
| `browsers` (`br`) | targets + preferred launch id |
| `doctor` | `collectDoctorReport` (+ optional `--auth` / `--browser`) |
| `clean` / `delete` (`rm`) | clean* / delete* |

## Related

- [`emit.md`](emit.md) · [`aliases.md`](aliases.md)
- [`phases/refactor.md`](../../phases/refactor.md) Wave C/D
- [`../core/README.md`](../core/README.md)
