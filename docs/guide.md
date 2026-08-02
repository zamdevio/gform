# Guide

## Install

```bash
pnpm install
pnpm exec playwright install chromium
pnpm build
pnpm i -g .
```

Data lives under `~/.local/share/gform/` (see [portable.md](./portable.md)).

## Commands

| Command | Purpose |
|---|---|
| `gform list` (`ls`) | Resolvable forms (cwd `./forms` + library) |
| `gform init <url>` | Scaffold YAML from a public form URL |
| `gform add <source>` | Install YAML into `$GFORM_HOME/forms` |
| `gform rename <from> <to>` (`ren`) | Rename library + cwd `./forms` twin |
| `gform edit <form>` | `$EDITOR` / `--editor`, or `--ask` full config REPL |
| `gform verify [target]` (`ver`) | Zod-check form config(s) |
| `gform inspect <target>` (`insp`) | Public metadata + risk flags |
| `gform run <form>` | Execute steps |
| `gform run <form> --headed` / `--headless` | Visible vs unattended |
| `gform run <form> --auth` (`-A`) | Load session (active → picker → first) |
| `gform run <form> --profile <name>` (`-pr`) | One-shot profile (implies `--auth`) |
| `gform run list\|show\|last` (`ls` / `sh`) | Artifact history (listing UI; `--json` raw) |
| `gform restore <id>` (`rs`) | Restore form YAML from artifact `config.yaml` |
| `gform version` / `-V` | Print CLI version (`--check` / `--reset` for npm) |
| `gform auth create\|activate\|list\|verify` | Google session profiles |
| `gform browsers list\|default\|setup` (`br`) | Playwright launch browsers |
| `gform doctor` / `--auth` / `--browser` | Host health (saved / live auth / launch probe) |
| `gform delete` (`rm`) | Remove library forms (`--yes` / `-y`) |

Short aliases (`ls`, `rm`, `ver`, `br`, …) and multi-char flags (`-jp`, `-ncl`, `-nlc`, `-nlp`) expand before Commander parses — same as the long forms. Debug is global only: `-d` / `--debug`.

`<form>` can be a name (`contact`) or a path (`forms/foo.yaml`).

## Add a form

**From a live URL (preferred):**

```bash
gform init 'https://docs.google.com/forms/d/e/…/viewform' --name my-form
gform edit my-form --ask              # fill placeholders interactively
# or: gform edit my-form --editor code
gform verify my-form
gform run my-form --policy demo
```

Project `./forms/` is optional (cwd override). Prefer the library under `$GFORM_HOME/forms/`. Repo `forms/` and `profiles/` are **examples** (starter template / future snippets), not part of the core package — see [portable.md](./portable.md).

**By hand:**

1. Copy template → library: `cp forms/_template.yaml ~/.local/share/gform/forms/my-form.yaml` (or `gform init`)
2. Set `name`, `url`, `steps`
3. `gform verify my-form` → develop with `--headed` → `submit`

## Edit

```bash
gform edit contact                  # $EDITOR, else detected IDE
gform edit contact --editor cursor
gform edit contact --ask            # full interactive config REPL
gform edit contact --ask --editor code   # REPL, then open
gform edit contact --print          # resolved path only
```

### `edit --ask` REPL

Esc cancels the current prompt / goes back a level.

```text
Main
  Form meta (name, url)
  Options (headed, timeouts, variantMode, unique fields, …)
  Steps
    edit / insert / delete / reorder
    change action type (text|radio|checkbox|…)
    edit value / question
    pool: view · add · edit · delete · clear · replace-all
    bulk edit answers · append to pools · clear pools
  Save & validate
  Open in $EDITOR
  Quit
```

Pools still drive `--repeat` via `variantMode`. Editing a value syncs `pool[0]`.

### Unique field rules

In YAML (or via Options → unique in `--ask`):

```yaml
options:
  unique:
    scope: history   # or batch
    fields:
      - Name
      - Comments
```

When set, a run is **skipped** (`reason: unique-field`) if those resolved answers already appeared on a successful run (history) or earlier in this `--repeat` wave (batch). Independent of `--once` / `--skip-duplicates` (whole-payload fingerprint).

## Rename

```bash
gform rename contact contact-info
gform rename contact contact-info --force
```

Updates `$GFORM_HOME/forms/` and `./forms/` twin when present. History/artifact ids keep the old form name (historical truth).

## Step reference

| action | Required fields | Notes |
|---|---|---|
| `radio` | `question`, `value` | Exact question + option labels |
| `checkbox` | `question`, `values[]` | One or more options |
| `text` | `question`, `value` | Short/long answer |
| `select` | `question`, `value` | Dropdown |
| `next` / `back` / `submit` | — | Submit is classified (`ok`/`captcha`/…) |
| `wait` | `ms` | Sleep |
| `pause` | — | Playwright Inspector; **blocks unattended runs** |

## Process

```text
YAML → validate → launch Chromium → open URL → run steps → classify submit → close
```

On step failure, screenshots land under `$GFORM_HOME/artifacts/<16-hex-id>/screenshots/`.
`gform run show|last` prints resolved **Answers** + submit outcome, then the full manifest.
New runs also store `config.yaml` (source form snapshot) — restore with `gform restore <id>`.

## Unattended checklist

- [ ] All pages answered in YAML
- [ ] Last step is `submit` (not `pause`)
- [ ] `gform run … --headless` (or `--policy load`)
- [ ] Only if needed: `gform auth create` → `activate` → `--auth`
