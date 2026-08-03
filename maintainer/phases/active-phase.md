# Active phase

## Long arc

Runtime-agnostic core (context + adapters + emit): **[`refactor.md`](refactor.md)** — execute wave-by-wave, not one PR. OS matrix: **[`ci.md`](ci.md)**.

## Recently shipped

- Naming: `@zamdevio/gform-core`, docs `thegform.pages.dev`
- Soft/hard walls: [`../systems/core/walls.md`](../systems/core/walls.md)
- CLI styling + listing: [`../systems/cli/README.md`](../systems/cli/README.md)
- Docs lowercase + `systems/core/*` maps + `agents/` + `.cursor/rules`
- Wave A–C: types, engine subdirs, emit + CLI logger ([`../systems/cli/emit.md`](../systems/cli/emit.md))
- Auth multi-profile + host-aware browser discovery (WSL/Win/mac/Linux)
- Inspect/run intro; `run show -v`; richer `run list`; SIGINT + run footer timers; `cancelled` status on write
- Interactive `clean` (y/N); tree layout rules; **`browsers` top-level** (list/check/default/setup) + auth `--open` / `--default-browser`
- Auth create/verify session gate (myaccount + cookies; email + duplicate block)
- **`gform doctor`** (+ `--auth` live verify, `--browser` launch probe); versions / library / last run / home writable; verify mutates meta (`ok` / `invalid` / `inconclusive` — network ≠ logout)
- **CLI aliases** — [`../systems/cli/aliases.md`](../systems/cli/aliases.md): `ls`/`rm`/`ver`/`br` + run/init shorts + `-jp`/`-ncl`/…; help dim short + Options inject; global `-d` only
- **Terminal §1/§1b** — honest timers (`shared/timer`) + TTY/CI destructive confirms on clean/delete/auth delete
- **Artifact ids** — 16-hex dirs, `config.yaml` snapshot, `artifacts/index.json` cache + heal, `gform restore` / `rs`
- **`gform version`** — command + `-V` (no `--version`); `--check` / `--reset` + `$GFORM_HOME/state/version.json`
- **Post-banner update notice** — yellow `▲` `[notice]` after command header; 24h cache refresh; `GFORM_UPDATE_PACKAGE` smoke override
- **OSC-8 hyperlinks** — `shared/link` on inspect / run / list / path success lines (TTY + known terminal; `FORCE_HYPERLINK`)
- **Live worker panel** — default on TTY (`shared/progress`); `--no-live` / `-nl` for print-and-go; slick finish lines
- **Help appendix** — Workflows / Examples / Documentation ([`../systems/cli/help.md`](../systems/cli/help.md))
- **Honest timers** — `attachWallTimer` on remaining listing/scaffold cmds; docs command pages under `docs/commands/`
- **Headless default** — `gform run` is headless; `--headed` opt-in; concurrency cap warns correctly; GUI launch falls back to headless
- **Worker max 16** + unique/`-sd` notices; knip barrels trimmed
- **P0 form config + terminal §1c/§2b** — prompt façade (`shared/prompt`); edit `--ask` cancel once + reclaim; YAML header stamp; headed/repeat starters with intro provenance

## Next (ordered)

1. **[`form.md`](form.md)** — **ACTIVE** — F0–F1 landed. Next: F2 fill handlers → F3 chrome. Blocks show until F3.
2. **[`policy.md`](policy.md)** P1+ (`gform show`, form pickers, zip) — **on hold** until [`form.md`](form.md) F3; then resume (P0 already landed).
3. Wave D JSON smokes ([`terminal.md`](terminal.md) §4) — parallel OK
4. [`ci.md`](ci.md) — GitHub Actions ubuntu/macOS/Windows — parallel OK
5. Hold publishing core / first `zamdevio/gform` push until purity waves + [`refactor.md`](refactor.md) **Wave I** (`@expgov/cli` export governance + release checklist)
