# Policies

Named run presets and how they merge with CLI flags and form YAML.

Related: [concepts](./concepts.md) · [commands/run](./commands/run.md) · [commands/policies](./commands/policies.md) · [repeat](./repeat.md)

## List forms (optional live flags)

```bash
gform list
gform ls
gform list --policy          # also fetch live risk flags
gform list --policy --json
```

Output includes steps, pools, history counts. `--policy` on **list** means “fetch live risk flags” — not the same as `run --policy`.

## Named run policies

```bash
gform policies
gform pol
gform policies --json

gform run contact --policy safe
gform run contact --policy demo
gform run contact --policy load
gform run contact --policy watch
```

| Policy | Defaults (from core) |
|---|---|
| `safe` | 1× headless; `--once`; `--skip-duplicates`; `--strict`; `variantMode: rotate` |
| `demo` | 1× headed; soft walls can assist on TTY |
| `load` | 10× headless; concurrency 5; skip-duplicates; continue-on-error; rotate |
| `watch` | 1× headed + keep-open |

Policies set **how** the run behaves. They do not rewrite step answers.

## Precedence

Highest wins:

1. Explicit CLI flags you actually passed
2. Named `--policy` / `-P`
3. Form YAML `options` starters (`headed`, `repeat`, …)
4. Engine defaults

```bash
gform run contact --policy load --repeat 3 --concurrency 2
```

Run intro prints provenance for headed / repeat / concurrency so the merge is visible.

## Choosing a policy

| Goal | Start with |
|---|---|
| Watch + assist | `demo` or `watch` |
| Single careful submit | `safe` |
| Parallel varied repeats | `load` + step `pool`s |
| Custom | omit `--policy` and pass flags |

Max workers: **16** (capped; also capped at `--repeat`).
