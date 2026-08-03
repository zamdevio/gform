# delete

Remove form YAML files from the **global library only** (`$GFORM_HOME/forms/`). Does not touch cwd `./forms/`, run artifacts, or auth.

For generated data, use [clean.md](./clean.md).

## delete one form

```bash
gform delete                       # TTY: pick a form
gform delete contact
gform rm contact                      # alias
gform delete contact --yes            # skip confirm
```

Shows a preview (name, steps, path), then confirms on TTY. `--yes` / `-y` required for non-TTY.

## delete all library forms

```bash
gform delete all
gform delete all --yes
```

Lists every library form, confirms, then removes all. **cwd `./forms/` is untouched.**

## delete vs clean

| command | removes |
|---|---|
| `gform delete contact` | one library form YAML |
| `gform delete all` | all library form YAMLs |
| `gform clean artifacts` | run output dirs |
| `gform clean history` | dedupe ledger |
| `gform clean auth` | session profiles |

Deleting a form does not delete its past run artifacts — clean those separately if needed.

## gotchas

- Name accepts `contact` or `contact.yaml` — resolves library basename.
- Aborted delete prints: "Use `gform clean` for artifacts/history/auth."
- Project-local `./forms/foo.yaml` is never deleted by this command — remove manually or use your file manager.
- History rows for deleted forms remain in `history.jsonl` until `gform clean history`.

## related

- [list.md](./list.md) — see what's installed
- [clean.md](./clean.md) — purge artifacts and history
- [add.md](./add.md) — reinstall a form
- [portable.md](../portable.md) — library path
