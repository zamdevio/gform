# Repeat, dedupe, parallel, inspect

## Inspect (no guessing)

```bash
gform inspect police-slm-survey
gform inspect 'https://docs.google.com/forms/d/e/.../viewform'
gform inspect police-slm-survey --json
```

Reads public HTML / `FB_PUBLIC_LOAD_DATA_` only:

- title, questions, types, options, required
- file-upload presence
- closed / login-wall / already-responded signals
- invisible captcha attribute when present

Does **not** invent “limit to 1 response” from opaque ints.

## Runtime gates

`gform run` inspects first (unless `--skip-inspect`), then probes the live page after open. Aborts on closed, login wall (without `--auth`), already-responded, file upload, or `--strict` + captcha flag.

## Repeat

```bash
gform run form --headless --repeat 5 --delay 2s
```

## Dedupe (local ledger)

Successful payloads append to `$GFORM_HOME/history.jsonl` with a fingerprint of name+url+steps.

```bash
gform run form --headless --once                 # skip if fingerprint already succeeded
gform run form --headless --repeat 5 --skip-duplicates
```

## Variants (pools) — the missing piece for useful repeats

Without pools, `--repeat 10 --skip-duplicates` skips 9–10 times: every run is the **same** fingerprint.

Add `pool:` on steps so each run resolves different answers:

```yaml
- action: radio
  question: "What is your age range?"
  value: "18-25"
  pool: ["18-25", "26-35", "36- 45"]

- action: text
  question: "..."
  value: "default"
  pool:
    - "Answer A ({{i}})"
    - "Answer B ({{i}})"
```

```bash
gform run form --headless --repeat 10 --concurrency 3 --skip-duplicates
gform run form --headless --repeat 10 --variant-mode random --skip-duplicates
```

`rotate` (default) picks `pool[(runIndex-1) % len]`. `{{i}}` / `{{run}}` expand to the run number.
