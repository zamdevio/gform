# run

Execute a form against the live Google Form page. This is the main operator command — everything else (init, edit, verify) exists to get you here safely.

## basic run

```bash
gform run contact
gform run ./forms/contact.yaml
gform run contact --policy demo
gform run contact --headless
gform run contact --headed
```

`<form>` resolves by name (cwd `./forms/` then library) or as an explicit YAML path. See [portable.md](../portable.md) for lookup order.

Preflight `inspect` runs automatically unless you pass `--skip-inspect`. See [inspect.md](./inspect.md) for risk flags.

## live panel vs print-and-go

On a TTY, `gform run` shows a **live worker panel** — one line per parallel worker updating in place. Good for watching repeat batches.

```bash
gform run contact -r 10 -C 3          # live panel (default on TTY)
gform run contact -r 10 -C 3 -nl       # print-and-go logs
gform run contact -r 10 -C 3 --no-live
```

Use `-nl` / `--no-live` when piping logs, in CI, or when the panel fights your terminal multiplexer. Non-TTY environments skip the panel automatically.

## repeat, concurrency, pools

```bash
gform run contact -r 10 -C 5 --delay 2s
gform run contact -r 10 -C 3 --skip-duplicates
gform run contact -r 10 --variant-mode random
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

**Concurrency clamp:** if `-C` exceeds `-r`, gform warns and clamps workers to the repeat count — extra slots would sit idle.

**Pools matter for repeats:** without `pool:` on steps, every repeat resolves the same answers. `--skip-duplicates` then skips almost everything. Add pools in YAML (or via `gform edit --ask`) so each run gets a distinct fingerprint. See [repeat.md](../repeat.md).

## auth and login walls

```bash
gform run contact --auth
gform run contact --profile work
gform run contact -A -pr work
```

`--profile` implies `--auth`. Resolution order: explicit `--profile` → active profile → TTY picker → first profile (non-TTY).

Login-wall forms need `--auth` or they abort at preflight. See [auth.md](../auth.md) for creating profiles.

## soft walls and assist

On a TTY with a **headed** browser, soft walls (captcha, login prompt mid-run, validation errors) **pause** for human assist — solve in the window, press Enter, continue.

```bash
gform run contact --headed              # assist enabled (default)
gform run contact --headed --no-assist  # fail fast on soft walls (CI)
```

Headless / non-TTY: soft walls fail with a clear tip. Use `--policy demo` or `watch` for headed debugging. Full semantics: [limitations.md](../limitations.md).

`--strict` aborts early when invisible captcha is detected (used by `safe` policy).

## policies

Named presets bundle common flag combinations:

```bash
gform policies
gform run contact --policy safe
gform run contact --policy demo
gform run contact --policy load
gform run contact --policy watch
```

CLI flags always override policy defaults. Details: [policies.md](../policies.md) and [policies command](./policies.md).

## browse past runs

```bash
gform run list
gform run ls                            # alias
gform run list --form contact
gform run list --status failed
gform run list --policy load
gform run list -j

gform run show a3f9c1e2b4d60718
gform run sh a3f9c1e2                  # prefix match
gform run show <id> -v                  # verbose batch children

gform run last
gform run last -j
```

Every run writes artifacts under `$GFORM_HOME/artifacts/` — manifests, logs, config snapshots, screenshots. See [artifacts.md](../artifacts.md).

Restore a frozen config: [restore.md](./restore.md).

## other useful flags

```bash
gform run contact --keep-open           # leave browser open (watch policy)
gform run contact --trace               # screenshot every step
gform run contact --pw-trace            # Playwright trace.zip in artifact dir
gform run contact --forms-dir ./forms   # override lookup root
```

## gotchas

- **max concurrency is 5** — hard cap in the CLI.
- **reserved form names** (`list`, `show`, `last`, `ls`, `sh`) collide with `run` subcommands — pick another name at init/add time.
- **file-upload forms** abort unless you add a `pause` step for manual upload.
- **C > r** clamps with a warning — not an error.
- Run prints an artifact id on finish; use `gform run show <id>` to inspect outcomes.

## related

- [repeat.md](../repeat.md) — pools, dedupe, variant modes
- [policies.md](../policies.md) — preset details
- [artifacts.md](../artifacts.md) — layout, restore, history
- [limitations.md](../limitations.md) — soft vs hard walls
- [auth.md](../auth.md) — session profiles
- [inspect.md](./inspect.md) — preflight risk flags
- [restore.md](./restore.md) — recover config from a run
