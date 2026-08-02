# edit

Open a form YAML in your editor, or walk through answers interactively with `--ask`.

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

Use this for bulk YAML edits — restructuring steps, adding `pool:` arrays, tweaking timeouts.

## interactive REPL (`--ask`)

```bash
gform edit contact --ask
gform edit contact --ask --editor code   # REPL first, then open editor
```

`--ask` launches a full config REPL:

- form meta (name, url)
- options (headed, timeouts, variant mode, unique fields)
- steps — edit, insert, delete, reorder
- per-step pools and values

Esc cancels the current prompt or goes back a level.

### when to use `--ask`

| use `--ask` | use editor |
|---|---|
| first pass after `gform init` (fill placeholders) | adding many steps at once |
| tweaking a few answer values | copy-paste YAML from another form |
| setting up `pool:` for repeat runs | regex/search-replace across file |
| non-technical teammate filling answers | git diff review |

## pools and unique fields

For repeat runs, add `pool:` on steps so each wave resolves different answers:

```yaml
- action: radio
  question: "Age range?"
  value: "18-25"
  pool: ["18-25", "26-35", "36-45"]
```

Use `--ask` to add pools without hand-editing YAML. Without pools, `--repeat` + `--skip-duplicates` mostly skips. See [repeat.md](../repeat.md).

`unique:` fields (or the options-level unique list) prevent duplicate values across repeats — useful for email-like fields.

## lookup

```bash
gform edit contact --forms-dir ./forms
```

Resolves `contact` against the override root, then cwd `./forms/`, then library.

## gotchas

- `--print` is useful in scripts: `path=$(gform edit contact --print)`.
- `--ask` writes the file when you finish — no separate save step.
- After editing, run `gform verify contact` before a headed demo run.
- Editor mode does not validate on save — `verify` catches schema mistakes.

## related

- [init.md](./init.md) — scaffold then edit
- [verify.md](./verify.md) — validate after edits
- [repeat.md](../repeat.md) — pools and variant modes
- [guide.md](../guide.md) — full `--ask` menu reference
- [run.md](./run.md) — execute the form
