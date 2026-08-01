# Policies & advanced listing

## List forms (with local + optional live policy)

```bash
gform list
gform list --policy          # also fetch live risk flags
gform list --policy --json
```

Output includes steps, whether pools exist, and history counts (`ok/fail/skip`).

`--policy` adds flags like `ok`, `login`, `closed`, `captcha`, `file-upload`.

## Named run policies

```bash
gform policies
gform policies --json

gform run police-slm-survey --policy safe
gform run police-slm-survey --policy demo
gform run police-slm-survey --policy load
gform run police-slm-survey --policy watch
```

| Policy | Meaning |
|---|---|
| `safe` | 1× headless, `--once`, `--skip-duplicates`, `--strict` |
| `demo` | 1× headed (watch only) |
| `load` | 10× headless, concurrency 5, skip-duplicates, continue-on-error |
| `watch` | 1× headed + keep-open |

CLI flags always override policy defaults:

```bash
gform run police-slm-survey --policy load --repeat 3 --concurrency 2
```
