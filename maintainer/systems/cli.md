# CLI host subsystem

> **Split started:** prefer [`cli/README.md`](cli/README.md) + [`cli/emit.md`](cli/emit.md). This file keeps the command map + tokens until `cli/commands.md` / help polish land.

## Purpose

Thin Commander host — argv, colored help, banners, `--ask` UI, channel logger. Domain logic stays in `@zamdevio/gform-core`.

## Stack

| Piece | Library / path |
|-------|----------------|
| Args | `commander` |
| Colors | `chalk` + `shared/style.ts` |
| Logger | `shared/logger/` — `[gform] [info] …` |
| Emit | `shared/run/render-run-event.ts` |
| Help | `shared/help.ts` |
| Banner | `shared/banner.ts` + `ansi.ts` `header()` |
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

## Color tokens

| Token | Color | Use |
|-------|-------|-----|
| `accent` | cyan | flags, usage rest |
| `ok` | green | success |
| `warn` | yellow | warnings |
| `err` | red | errors |
| `dim` | dim | descriptions, box borders |
| `magenta` | magenta | section headers |
| `tip` | `#FF8C00` | tips |

## Banner

One box per real command; skipped for help / root help / silent / json. See [`cli/emit.md`](cli/emit.md).

## Help polish (planned)

Workflows + Examples — see [`phases/aliases.md`](../phases/aliases.md) and the Workflows note historically in this file: root appendix + per-command examples (copy-paste argv only).

## Command map

| CLI | Core |
|-----|------|
| `list` / `init` / `add` / `rename` / `edit` / `verify` / `inspect` | library + inspect + init |
| `run` (+ list/show/last) | `runFormBatch` / artifacts |
| `policies` | `listPolicies` |
| `auth login` | `interactiveGoogleLogin` |
| `clean` / `delete` | clean* / delete* |

## Related

- [`cli/emit.md`](cli/emit.md) — emitter pipe
- [`phases/logger.md`](../phases/logger.md) · [`phases/aliases.md`](../phases/aliases.md)
- [`phases/refactor.md`](../phases/refactor.md) Wave C/D
