# CLI host subsystem

## Purpose

Thin Commander host — argv, colored help, banners, `--ask` UI. Domain logic stays in `@zamdevio/gform-core`.

Pattern copy-cat: **nodehunter / expgov / i18nprune** (chalk tokens, box header, `configureCliHelp`).

## Stack

| Piece | Library |
|-------|---------|
| Args | `commander` |
| Colors | `chalk` + `packages/cli/src/shared/style.ts` |
| Help | `packages/cli/src/shared/help.ts` (`configureCliHelp`) |
| Banner | `packages/cli/src/shared/banner.ts` + `ansi.ts` `header()` |
| Prompts | `@inquirer/prompts` (edit `--ask`, auth login Enter) |
| Build | `tsup` at repo root → `dist/cli.js` |

## Color tokens

| Token | Color | Use |
|-------|-------|-----|
| `accent` | cyan | flags, usage rest |
| `ok` | green | success, command names in help |
| `warn` | yellow | warnings; `(default: …)` |
| `err` | red | errors |
| `dim` | dim | descriptions, box borders |
| `magenta` | magenta | `Usage:` / section headers |
| `blue` | blue | optional binary in examples |
| `tip` | `#FF8C00` | tips |

`configureStyle(noColor)` / `--no-color` / `NO_COLOR` → identity passthrough.

## Banner

```
╭────────────────────────────────╮
│ ⚡ gform run — execute steps…  │
╰────────────────────────────────╯
```

Printed once per command in `preAction` (skipped for `help`). Mark: `⚡`.

## Help

- Root bare `gform` → root help (exit 0)
- `gform help [cmd]` ≡ `gform <cmd> -h`
- Colorized Usage / Options / Commands; box header prepended

## Global flags

| Flag | Role |
|------|------|
| `--debug` | God-tier diagnostics |
| `--no-color` | Plain output |

## Run soft-wall flags

| Flag | Role |
|------|------|
| `--no-assist` | Never pause for captcha/login/validation |
| `--headed` / `--headless` | Visible vs unattended (assist needs headed) |
| `--auth` | Load `$GFORM_HOME/auth/google.json` |
| `--strict` | Hard-fail inspect captcha / file-upload flags |

## Command map

| CLI | Core |
|-----|------|
| `list` / `init` / `add` / `rename` / `edit` / `verify` / `inspect` | library + inspect + init |
| `run` (+ list/show/last) | `runFormBatch` / artifacts |
| `policies` | `listPolicies` |
| `auth login` | `interactiveGoogleLogin` |
| `clean` / `delete` | clean* / delete* |

## Related phases

- [`limits.md`](../phases/limits.md) — soft vs hard walls
- [`refactor.md`](../phases/refactor.md) — runtime-agnostic core (**Waves C/D** split this file → `systems/cli/{README,emit,json}.md`)
- [`systems/core/README.md`](core/README.md) — engine maps
- [`systems/README.md`](README.md) — package split one-liner
