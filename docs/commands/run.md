# run

Execute a form against the live Google Form page. This is the main operator command — everything else (init, edit, verify) exists to get you here safely.

## basic run

```bash
gform run <form>
gform run ./forms/foo.yaml
gform run <form> --policy demo
gform run <form> --headed
```

Default is **headless** (no window). Pass `--headed` to watch. If the GUI cannot open (no display / WSLg / X11), gform warns and falls back to headless instead of dying.

`<form>` resolves by name (cwd `./forms/` then library) or as an explicit YAML path. See [portable.md](../portable.md) for lookup order.

Preflight `inspect` runs automatically unless you pass `--skip-inspect`. See [inspect.md](./inspect.md) for risk flags.

## live panel vs print-and-go

On a TTY, `gform run` shows a **live worker panel** — one line per parallel worker updating in place. Good for watching repeat batches.

```bash
gform run <form> -r 10 -C 3          # live panel (default on TTY)
gform run <form> -r 10 -C 3 -nl       # print-and-go logs
gform run <form> -r 10 -C 3 --no-live
```

Use `-nl` / `--no-live` when piping logs, in CI, or when the panel fights your terminal multiplexer. Non-TTY environments skip the panel automatically.

## repeat, concurrency, pools

```bash
gform run <form> -r 10 -C 5 --delay 2s
gform run <form> -r 10 -C 3 --skip-duplicates
gform run <form> -r 10 --variant-mode random
```

| flag | purpose |
|---|---|
| `-r` / `--repeat <n>` | run N times (batch) |
| `-C` / `--concurrency <n>` | parallel workers (max **5**) |
| `--delay <duration>` | pause between sequential repeats (`2s`, `500ms`) |
| `--once` | skip if this exact fingerprint already succeeded |
| `--skip-duplicates` | skip fingerprints that already succeeded in history |
| `--continue-on-error` | keep going after a failed repeat |
| `--variant-mode rotate\|random` | how step `pool:` values are picked |

**Concurrency clamp:** if `-C` exceeds the worker max (**5**) or `-r`, gform warns and caps workers — extra slots would sit idle. Example: `-r 5 -C 10` → warn, use **5**.

**Pools matter for repeats:** without `pool:` on steps, every repeat resolves the same answers. `--skip-duplicates` then skips almost everything. Add pools in YAML (or via `gform edit --ask`) so each run gets a distinct fingerprint. See [repeat.md](../repeat.md).

## auth and login walls

```bash
gform run <form> --auth
gform run <form> --profile work
gform run <form> -A -pr work
```

`--profile` implies `--auth`. Resolution order: explicit `--profile` → active profile → TTY picker → first profile (non-TTY).

Login-wall forms need `--auth` or they abort at preflight. See [auth.md](../auth.md) for creating profiles.

## soft walls and assist

On a TTY with a **headed** browser, soft walls (captcha, login prompt mid-run, validation errors) **pause** for human assist — solve in the window, press Enter, continue.

```bash
gform run <form> --headed              # watch + assist on TTY
gform run <form> --headed --no-assist  # fail fast on soft walls (CI)
```

Headless / non-TTY: soft walls fail with a clear tip. Use `--policy demo` or `watch` for headed debugging. Full semantics: [limitations.md](../limitations.md).

`--strict` aborts early when invisible captcha is detected (used by `safe` policy).

## policies

Named presets bundle common flag combinations. See [policies.md](./policies.md).

```bash
gform run <form> --policy safe
gform run <form> --policy load
gform run <form> --policy demo --headed   # demo already headed; explicit is fine
```

## browse past runs

```bash
gform run list
gform run list --form <form>
gform run show <id>
gform run last
```

## other useful flags

| flag | purpose |
|---|---|
| `--keep-open` / `-ko` | leave browser open after finish (headed) |
| `--trace` | screenshot every step (default: failures only) |
| `--pw-trace` | Playwright `trace.zip` in the artifact dir |
| `--skip-inspect` | skip preflight metadata inspect |

## gotchas

- Reserved form names: `list`, `ls`, `show`, `sh`, `last` — cannot be library form names.
- YAML `options.headed` defaults to **false**; `--headed` overrides for this invocation.
- Soft-wall assist needs a real window — headless fallback disables assist.

## related

- [inspect](./inspect.md) · [auth](./auth.md) · [policies](./policies.md) · [repeat](../repeat.md) · [artifacts](../artifacts.md)
