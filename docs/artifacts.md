# Artifacts, history, trace, debug

## Layout

```text
$GFORM_HOME/artifacts/
  index.json                 # cache for run list/show (auto-heals)
  a3f9c1e2b4d60718/          # 16-hex id (no time stamp in the name)
    manifest.json
    config.yaml              # frozen source YAML for this run
    run.log
    content/                 # only when a file step copied bytes (source / path / url / Drive fetch)
    screenshots/             # only when a PNG is saved (fail / --trace)
  b7e14d90c2a81f33/          # batch parent
    batch.json
    config.yaml
    r01/ … rNN/
```

Ids are **16 lowercase hex** chars. Sort order for `run list` comes from manifest `startedAt`, not the directory name.

`index.json` is a **cache**, not source of truth. Create/finish write through it; `run list` / `run show` verify dir-set + manifest mtimes and rebuild when stale. `gform run delete` / `run rm` removes one top-level dir, drops its index row, and rewrites matching `history.jsonl` lines — unique / `--once` / `--skip-duplicates` then forget that run. Bulk wipe stays on `gform clean artifacts` (see [clean](./commands/clean.md) · [run delete](./commands/run.md#delete-one-artifact)).

Live (`status=running` with recent writes) artifacts are **protected**: `run delete` / `clean artifacts` skip or refuse them and tell you to wait (or pass `--force` for stale-running / override). During a live run, outside edits to manifests / `run.log` / `history.jsonl` log a warning so you know something mutated the tree.

Every finished or skipped run freezes a stable **`reason`** code plus a human **`message`** (see `RUN_REASON_META` in core). `run list` / `run show` color the reason by tone; messages stay dim. Batches do **not** invent a parent message — list shows summary counts (`✓`/`✗`/`⊘`/`■`) and only surfaces a parent reason when every child shares the same code.

`run list` labels top-level dirs as **single** or **batch** (JSON `kind` remains `"run"` | `"batch"`).

Skipped duplicates / unique-field collisions still get a tiny `manifest.json` (`status: skipped`). Unique `scope: history` also reads successful **children inside batches**, not only solo run dirs.

## Config snapshot + restore

Every new run/batch copies the form YAML into `config.yaml` (raw bytes) and records a `config` pointer on the manifest:

```json
"config": {
  "path": "config.yaml",
  "sourcePath": "/home/…/forms/contact.yaml",
  "sha256": "…"
}
```

```bash
gform restore <id>                 # → $GFORM_HOME/forms/<name>.yaml
gform restore <id> --save-as other # new name (rewrites YAML name:)
gform restore <id> --force         # overwrite existing
gform rs <id> -a other             # alias
```

If the form already exists, restore refuses unless `--force` or `--save-as`. Older artifacts without `config.yaml` cannot be restored this way.

## Resolved answers (frozen facts)

Every run stores the **post-pool** answers on the manifest:

```json
"answers": [
  { "action": "text", "question": "Name", "value": "Abdisamed" }
],
"uniqueSignature": "Name=Abdisamed\nComments=…"
```

```bash
gform run last
# Answers (resolved)
#   1. text  Name → Abdisamed
#   …
# Submit: ok (…)
```

## Submit outcome (frozen facts)

Every run that hits a `submit` step records a `submit` block on `manifest.json`:

```json
"submit": {
  "outcome": "ok",
  "url": "https://docs.google.com/forms/d/e/…/formResponse",
  "evidence": "url=…",
  "at": "2026-08-01T18:00:00.000Z"
}
```

| outcome | Meaning |
|---|---|
| `ok` | Confirmation page / `formResponse` |
| `closed` | Form no longer accepting |
| `already` | Already responded |
| `login` | Login / permission wall after submit |
| `captcha` | CAPTCHA / unusual traffic |
| `validation` | Still on `viewform` with field errors |
| `timeout` | No decisive signal within `timeoutMs` |
| `error` | Browser/page closed or unexpected throw |

Run `status` is **`success` only when `submit.outcome === "ok"`** (or the YAML has no submit step). History rows also store `submit`.

```bash
gform run list
# … status=success  submit=ok
gform run show <id>   # full submit block in JSON
```

End of a run prints:

```text
id  a3f9c1e2b4d60718
→   gform run show a3f9c1e2b4d60718
```

## Screenshots vs traces

| Mode | Behavior |
|---|---|
| default | Screenshot **failed steps only** → `screenshots/step-NN-FAILED.png` |
| `--trace` | Screenshot **every step** (success + fail). Visual flipbook. |
| `--pw-trace` | Playwright `pw-trace.zip` in the run dir. Open with `npx playwright show-trace path/to/pw-trace.zip`. Heavier; separate from `--trace`. |

## Debug

`--debug` is the god-tier developer log: effective policy merge, fingerprints, resolved pool picks, inspect flags, submit outcome, paths written. Printed to stderr and mirrored into `run.log`.

```bash
gform run police-slm-survey --debug --trace
gform run police-slm-survey --policy load --pw-trace --debug
```

## History UI

```bash
gform run list
gform run list --form police-slm-survey --policy load
gform run list --status success
gform run show <id-or-prefix>
gform run show <batch-id>/r01
gform run last
gform run delete <id>          # one artifact + its history rows
gform run rm <id> --yes
gform restore <id>
```
