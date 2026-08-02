# edit

Open a form YAML in your editor, or walk through answers interactively with `--ask`.

Every write from `init` / `edit --ask` save / `restore` stamps a short header that points here — this page is the human contract for what that YAML can contain.

## open in editor (default)

```bash
gform edit contact
gform edit contact --editor cursor
gform edit contact --editor code
gform edit contact --editor vim
gform edit ./forms/contact.yaml
gform edit contact --print          # resolved path only, no editor
```

Editor resolution: `--editor` → `$EDITOR` → auto-detect (`cursor`, `code`, `nano`, `vim`).

Use this for bulk YAML edits — restructuring steps, adding `pool:` arrays, tweaking timeouts. Editor mode does **not** validate on save — run `gform verify` after.

## interactive REPL (`--ask`)

```bash
gform edit contact --ask
gform edit contact --ask --editor code   # REPL first, then open editor
```

`--ask` menu:

- **Form meta** — `name`, `url`
- **Options** — starters + engine knobs (see below)
- **Steps** — edit / insert / delete / reorder / bulk answers & pools
- **Preview changes** — dirty-only; field-level diff + schema status (Esc/Back reclaims)
- **Save** — dirty-only; Zod-check then write (stamped header). Main shows `✓` after
- **Open in $EDITOR** — optional; wall timer pauses while the editor is open
- **Quit** — receipt: `Saved · …`, `No changes written`, or discard warn

Ctrl+C / Ctrl+Z cancel the **whole** `--ask` session once (`[warn] edit cancelled (SIGINT|SIGTSTP)` + fail footer). Esc backs out silently (same as a **Back** / **Done** menu choice). At the top-level Main menu, Esc stays put and rings the terminal BEL — nowhere else to go.

Main prompt is compact: `* Main (name) · N steps · rotate` while dirty, `✓ Main …` after a successful save this session. **Preview** / **Save** only appear when something actually changed (visit-and-Esc without edits stays clean). Schema validity shows on Preview; Save re-checks before write.

### when to use `--ask`

| use `--ask` | use editor |
|---|---|
| first pass after `gform init` (fill placeholders) | adding many steps at once |
| tweaking a few answer values | copy-paste YAML from another form |
| setting up `pool:` for repeat runs | regex/search-replace across file |
| non-technical teammate filling answers | git diff review |

## form YAML shape

Minimal file:

```yaml
# gform form — https://thegform.pages.dev/commands/edit
# …

name: contact
url: https://docs.google.com/forms/d/e/…/viewform

options:
  headed: false
  variantMode: rotate

steps:
  - action: text
    question: Name
    value: Ada
  - action: submit
```

Unknown keys are **rejected** (`gform verify` / save in `--ask`).

### `options` (form config — not run `--policy`)

Run presets (`safe` / `demo` / `load` / `watch`) live on the CLI as `--policy`. Form YAML owns variants, unique rules, and **starters**.

| Key | Role |
|---|---|
| `headed` | **Starter** for headed launch. Applies only when CLI `--headed` / headed `--policy` did not set it. Run intro shows source (`form.yaml` vs `--headed` vs `policy demo`). |
| `repeat` | Optional **starter** for `-r`. CLI `-r` / policy win when set. |
| `variantMode` | `rotate` (default) or `random` — how step `pool`s pick across repeats. (`zip` = equal-length persona rows — coming soon.) |
| `unique` | `{ scope: history\|batch, fields: [question titles…] }` — skip when those resolved answers already succeeded (independent of `--once` / `-sd`). |
| `slowMo` | Playwright slow-mo ms (default `100`). |
| `timeoutMs` | Navigation / action timeout (default `30000`). |
| `locale` | Forms UI + browser locale (default `en-US`). |
| `labels` | Optional button label overrides (`next` / `back` / `submit` arrays). |

**Precedence for starters:** explicit CLI → named `--policy` → form YAML → engine default. Never silent YAML overrides — see [run.md](./run.md).

### `steps` actions

| Action | Fields | Notes |
|---|---|---|
| `text` | `question`, `value`, optional `pool` | Short answers; `pool` for repeats |
| `radio` | `question`, `value`, optional `pool` | Single choice |
| `select` | `question`, `value`, optional `pool` | Dropdown-style |
| `checkbox` | `question`, `values[]`, optional `pools[]` | Multi-select; `pools` = one pool per value slot |
| `next` / `back` | — | Multi-section navigation |
| `submit` | — | Final submit |
| `pause` | optional `message` | Soft-wall style wait for the operator (TTY) |
| `wait` | `ms` | Sleep between steps |

Every step may include optional `note` (documentation only).

### pools and unique fields

```yaml
- action: radio
  question: "Age range?"
  value: "18-25"
  pool: ["18-25", "26-35", "36-45"]
```

Without pools, `--repeat` + `--skip-duplicates` mostly skips (same fingerprint). See [repeat.md](../repeat.md).

```yaml
options:
  unique:
    scope: history   # or batch
    fields: [Email, Name]
```

## header stamp

`init`, `--ask` **Save**, and `restore` rewrite the leading comment block to the short canonical header (link to this page + option/step cheat sheet). Stamping twice never stacks duplicates.

## lookup

```bash
gform edit contact --forms-dir ./forms
```

Resolves `contact` against the override root, then cwd `./forms/`, then library.

## gotchas

- `--print` is useful in scripts: `path=$(gform edit contact --print)`.
- `--ask` only writes on **Save** (or save-before-editor) — Quit can discard.
- After editing, run `gform verify contact` before a headed demo run.
- Form `options.headed` / `repeat` are starters, not gods — CLI/policy win.

## related

- [init.md](./init.md) — scaffold then edit
- [verify.md](./verify.md) — validate after edits
- [run.md](./run.md) — execute + provenance
- [policies.md](./policies.md) — named run `--policy` presets (not form YAML)
- [repeat.md](../repeat.md) — pools and variant modes
- [guide.md](../guide.md) — workflow overview
