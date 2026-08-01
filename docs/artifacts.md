# Artifacts, history, trace, debug

## Layout

```text
$GFORM_HOME/artifacts/
  2026-…_batch_load_police-…/
    batch.json
    r01/manifest.json  run.log  screenshots/  [pw-trace.zip]
    r02/…
  2026-…_safe_police-…/          # single run (no batch parent)
    manifest.json
    run.log
    screenshots/
```

Skipped duplicates / unique-field collisions still get a tiny `manifest.json` (`status: skipped`).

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

## Screenshots vs traces

| Mode | Behavior |
|---|---|
| default | Screenshot **failed steps only** → `screenshots/step-NN-FAILED.png` |
| `--trace` | Screenshot **every step** (success + fail). Visual flipbook. |
| `--pw-trace` | Playwright `pw-trace.zip` in the run dir. Open with `npx playwright show-trace path/to/pw-trace.zip`. Heavier; separate from `--trace`. |

## Debug

`--debug` is the god-tier developer log: effective policy merge, fingerprints, resolved pool picks, inspect flags, submit outcome, paths written. Printed to stderr and mirrored into `run.log`.

```bash
gform run police-slm-survey --headless --debug --trace
gform run police-slm-survey --policy load --pw-trace --debug
```

## History UI

```bash
gform run list
gform run list --form police-slm-survey --policy load
gform run list --status success
gform run show <id-or-prefix>
gform run last
```
