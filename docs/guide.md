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

Full reference: [commands/](./commands/README.md).

| Command | Purpose |
|---|---|
| `gform list` (`ls`) | Resolvable forms — [commands/list.md](./commands/list.md) |
| `gform init <url>` | Scaffold YAML — [commands/init.md](./commands/init.md) |
| `gform add <source>` | Install into library — [commands/add.md](./commands/add.md) |
| `gform rename <from> <to>` (`ren`) | Rename — [commands/rename.md](./commands/rename.md) |
| `gform edit <form>` | Editor / `--ask` — [commands/edit.md](./commands/edit.md) |
| `gform verify [target]` (`ver`) | Zod-check — [commands/verify.md](./commands/verify.md) |
| `gform inspect [target]` (`insp`) | Risk flags — [commands/inspect.md](./commands/inspect.md) |
| `gform show [form]` (`sh`) | Resolved form config — [commands/show.md](./commands/show.md) |
| `gform run <form>` | Execute — [commands/run.md](./commands/run.md) |
| `gform run list\|show\|last` | Artifacts — [commands/run.md](./commands/run.md#browse-past-runs) |
| `gform restore <id>` (`rs`) | Restore YAML — [commands/restore.md](./commands/restore.md) |
| `gform version` / `-V` | Version — [commands/version.md](./commands/version.md) |
| `gform auth …` | Sessions — [commands/auth.md](./commands/auth.md) |
| `gform browsers …` (`br`) | Launch browsers — [commands/browsers.md](./commands/browsers.md) |
| `gform doctor` | Host health — [commands/doctor.md](./commands/doctor.md) |
| `gform delete` (`rm`) | Remove forms — [commands/delete.md](./commands/delete.md) |
| `gform clean …` | Purge data — [commands/clean.md](./commands/clean.md) |

Short aliases (`ls`, `rm`, `ver`, `br`, …) and multi-char flags (`-jp`, `-ncl`, `-nlc`, `-nlp`, `-nb`) expand before Commander parses — same as the long forms. Debug is global only: `-d` / `--debug`.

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

Ctrl+C / Ctrl+Z cancel the whole session once. Esc = back a level. Prefer **Quit** in the menu for a clean ok footer.

```text
Main
  Preview changes / Save          (only when dirty)
  Form meta (name, url)
  Options (headed, repeat starters, timeouts, variantMode, unique, …)
  Steps
    edit / insert / delete / reorder
    change action type (text|radio|checkbox|…)
    edit value / question
    pool: view · add · edit · delete · clear · replace-all
    bulk edit answers · append to pools · clear pools
  Open in $EDITOR
  Quit                            (Saved · … / No changes written)
```

Pools still drive `--repeat` via `variantMode`. Editing a value syncs `pool[0]`.

File steps: prefer `source.type` `local` | `gdrive` (`id` and/or `link`) | `remote` — or leave empty for headed assist. Full map: [file-uploads](./file-uploads.md).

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
- [ ] `gform run …` (headless default) or `--policy load`
- [ ] Only if needed: `gform auth create` → `activate` → `--auth`
