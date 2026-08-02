# Portable paths & form library

## Data home (output)

Default:

```text
~/.local/share/gform/
  auth/
    active.json
    profiles/<name>/storage.json
    profiles/<name>/meta.json
  forms/                 # global library (gform add)
  artifacts/             # <16-hex> runs/batches, index.json, config.yaml snapshots
  state/                 # CLI cache (version check throttle)
  history.jsonl
```

Override root:

```bash
export GFORM_HOME=/custom/gform
```

Also honors `XDG_DATA_HOME` (`$XDG_DATA_HOME/gform`).

## Form source (input) lookup

1. Explicit path: `gform run ./forms/foo.yaml`
2. Name lookup (`gform run foo`), search order (dirs that **exist** only):
   - `--forms-dir <dir>` (overrides env for this call)
   - `GFORM_FORMS_DIR`
   - `./forms/` (cwd) — **skipped if missing**
   - `$GFORM_HOME/forms/`

`edit --print` / not-found errors only list roots that were actually scanned.

## Scaffold from URL

```bash
gform init 'https://docs.google.com/forms/d/e/…/viewform' --name contact
gform init 'https://…/viewform' --name contact --cwd --force
```

Writes `$GFORM_HOME/forms/<name>.yaml` by default (and `./forms/` with `--cwd`).
Uses the same public metadata as `gform inspect`. Review placeholder answers before submit.

## Repo assets (examples, not core)

| Path | Role |
|---|---|
| `forms/_template.yaml` | Starter YAML users copy; shipped with the published root package via `files[]` |
| `profiles/` | Example answer snippets (future: load from `$GFORM_HOME/profiles` + cwd) |

These live at **repo root** as examples/assets. They are **not** source inside `@zamdevio/gform-core` or `packages/cli`. Real forms belong in `$GFORM_HOME/forms/` (or an optional cwd `./forms/` override).

## Library commands

```bash
gform add ./forms/police-slm-survey.yaml
gform add ./forms/police-slm-survey.yaml --save-as police
gform rename police police-slm
gform edit police-slm --ask
gform verify police
gform verify                 # all in global library
gform delete police              # preview, then y/N (default N)
gform delete police --yes        # skip prompt (required non-TTY / CI)
gform delete all --yes
```

`rename` updates the library file and a cwd `./forms/` twin when both exist.  
`delete` only touches `$GFORM_HOME/forms/`. Never project `./forms/`.

## Clean (generated only)

```bash
gform clean artifacts              # preview, then y/N (default N)
gform clean artifacts --yes        # skip prompt (required non-TTY / CI)
gform clean artifacts --older-than 7 --yes
gform clean all                    # artifacts + history + auth
```

Forms are **not** cleaned — use `gform delete`.
