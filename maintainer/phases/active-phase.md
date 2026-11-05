# Active phase

## Long arc

Runtime-agnostic core (context + adapters + emit): **[`refactor.md`](refactor.md)** — execute wave-by-wave, not one PR. OS matrix: **[`ci.md`](ci.md)**.

**Core paths / platform (with Wave E–F, not a product interrupt):** **[`platform.md`](platform.md)** — native `GFORM_HOME` defaults (macOS Application Support / Windows LOCALAPPDATA; WSL stays Linux-side). Lands **before or with** refactor Wave F §1 (`paths/home.ts`). P3 path smoke waits on [`ci.md`](ci.md). Systems: [`../systems/core/paths.md`](../systems/core/paths.md).

## Recently shipped

- Naming: `@zamdevio/gform-core`, docs `thegform.pages.dev`
- Soft/hard walls: [`../systems/core/walls.md`](../systems/core/walls.md)
- CLI styling + listing: [`../systems/cli/README.md`](../systems/cli/README.md)
- Docs lowercase + `systems/core/*` maps + `agents/` + `.cursor/rules`
- Wave A–C: types, engine subdirs, emit + CLI logger ([`../systems/cli/emit.md`](../systems/cli/emit.md))
- Auth multi-profile + host-aware browser discovery (WSL/Win/mac/Linux)
- Inspect/run intro; `run view -v`; richer `run list`; SIGINT + run footer timers; `cancelled` status on write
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
- **[`parse.md`](../shipped/core/parse.md) F0–F3** — shared `FormModel`, rating/title/collectEmail, init honesty, fill harden, branching metadata (**shipped**)
- Docs **agents** + **schema** pages; stamped YAML header → schema/agents; edit `--editor` agent handoff; form constants URL helpers in core
- **`gform view` / `v`** + shared TTY pickers (`shared/pick`) — view/inspect/edit/delete/rename + `run view`/`restore` artifacts; view enrich (starter provenance + pool summary); picker titles include list totals (`Select artifact · N`)
- **`variantMode: zip`** — equal-length persona rows; view Personas section; edit `--ask` + header/agent/docs refresh; optional `description` / `tags` / `schemaVersion`
- **`gform run delete` / `run rm`** — one artifact + index + history prune; `run list` labels **single** vs **batch**; unique history scans batch children
- **Run reasons + live protect** — stable `reason`/`message` on manifests/history; list/view color reasons; delete/clean skip live runs (`--force`); write-watch warns on outside mutations
- **CLI aliases expand** — auth `cre`/`act`/`ls`/`v`/`rm`/`ver`; browsers `chk`/`def`/`set`; clean `art`/`hist`; global `-nb` / `--no-banner`
- **Pick cancel footers** — Esc → clear error then fail timer footer (consistent across view/edit/run/auth)
- **Policy P3** — `action: file` + `content/` (cache/sniff/accept/verify); artifact `content/` + manifest; `run view` Config/Content; `gform list` tags/unique/variant
- **Platform P0–P1** — `resolveGformHome` native defaults (macOS Application Support / Windows LOCALAPPDATA; WSL Linux-side); unit tests; docs/platform + systems paths — companion to refactor Wave E–F
- **Prefer-ask PA0–PA1** — `-pa` / `--prefer-ask` on run (headed + TTY); `-H` short for `--headed`; file rematch + login-wall + headed-GUI fallback; headless `-pa`/`-ko` warn+ignore; non-TTY/CI/json/silent refuse up front — map [`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md)
- **Debug D0–D1** — global `-d` → core emit; quiet auto-decide; live `└──` breadcrumbs; step/browser/wall debug; `DBG` in `run.log` (no separate `debug.log`) — map [`../systems/core/debug.md`](../systems/core/debug.md)
- **Parse W1** — section page framing (`pageCount` / `[section i/n]` / implicit page 1)
- **Parse W2 (checkbox_grid) + [`files.md`](files.md)** — section-smoke fixture (all 12 types); form/section descriptions; `gform files` + `files:<name>`; equal pools on section smoke
- **Fill/submit edge** — choice stick + failed Next + dropdown absolute select + submit confirmation copy; user docs [`docs/edge-cases/`](../../docs/edge-cases/); receipt [`../shipped/core/fill-edge.md`](../shipped/core/fill-edge.md)

## Next (ordered)

1. **[`parse.md`](parse.md)** — duration live fixture (still open); W3 img/video (C→A)
2. Pressure / flake gate on owned section smoke (dropdown + checkbox + multi-section) — feed [`docs/edge-cases/`](../../docs/edge-cases/)
3. Wave D JSON smokes ([`terminal.md`](terminal.md) §4) — parallel OK
4. Refactor **Wave E → F** ([`refactor.md`](refactor.md)) — adapters + IO migration (platform **P1** native homes already shipped — see Recently shipped)
5. [`ci.md`](ci.md) — GitHub Actions ubuntu/macOS/Windows (+ platform P3 path smoke) — parallel OK with E/F
6. Hold publishing / first `zamdevio/gform` push until purity waves + [`refactor.md`](refactor.md) **Wave I** (`@expgov/cli`)

## Drafted (not next)

- Prefer-ask **PA2** (optional global) — only if needed; see [`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md)
- **[`browsers.md`](browsers.md)** — environment-aware browser capability + guidance (capability probe, actionable remedies, native/limited matrix). Not next; revisit alongside modern headless-ability concerns.
- **[`export.md`](export.md)** — `gform export` (library → disk); **`add` stays the import path** (no `import` cmd). Parallel OK if export stays library-scoped.
- **[`central.md`](central.md)** — shared gates / pageProbe / assist-pause / **C4 artifact·history listing** across inspect·run·view·clean (schedule after parse follow-ons or with purity waves).
- Platform **P2** migration notice (optional) — see [`platform.md`](platform.md); only after P1 shipped.
