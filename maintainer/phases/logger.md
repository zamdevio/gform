# Phase: CLI logger + output policy

> **Status:** core emit bridge + CLI logger/policy/flags landed with Wave C. Alias preprocess shorts shipped ([`aliases.md`](aliases.md)). Remaining: JSON envelopes (Wave D), prettier success line style tweaks.

**Goal:** Sexy, channel-aware CLI logger in `packages/cli` (not core). Core keeps emitting via `RunEmitter` (Wave C); CLI maps events → logger channels. Add global output flags.

**Peers:** `~/Tools/i18nprune/packages/cli/src/utils/logger/` + `ansi` line formatters + `RunOptions` gates.

---

## Scope

1. **Logger module** under `packages/cli/src/shared/logger/` (or `utils/logger/`):
   - Channels: `info`, `notice`, `warn`, `err`, `tip`, `verbose`, `debug` (gform-shaped; skip i18nprune `scan`/`cache` unless we grow those features).
   - Prefix: `[gform]`; channel tag `[info]` etc.
   - Policy: `canEmit(run, channel)` — quiet / silent / json gates.
2. **Global flags** (root Commander + preprocess shorts from [`aliases.md`](aliases.md)):
   - `--quiet` / `-q` — hide info/tip; keep warn/err
   - `--silent` / `-s` — almost nothing (err only, or err+exit)
   - `--no-log-channel` / `-nlc` — drop `[info]` tags
   - `--no-log-prefix` / `-nlp` — drop `[gform]`
   - `--json` / `-j` — machine envelope on stdout; human logs off (stderr policy TBD)
   - `--json-pretty` / `-jp` — **default `true`** when json mode (match user request; confirm vs i18nprune)
3. Wire every CLI command path off core `logger` / `console` toward this host logger (Wave C emit pipe preferred; dual-path ok briefly).
4. Retire / thin `packages/core/src/utils/logger.ts` chalk console use as Wave C lands (core → emit only).
5. Tests: policy matrix (quiet/silent/json/channel/prefix).
6. Docs: short user note when flags ship; maintainer `systems/cli/emit.md` + logger mention.

---

## Ordering

- **After** Wave B purity / shim cleanup.
- **With or just before** Wave C (`RunEmitter`) — logger is the CLI sink for emit.
- **After** [`aliases.md`](aliases.md) short flags for the new globals (shipped).
- JSON envelope details stay owned by refactor Wave D; this phase owns human logger + flag wiring that Wave D reuses.

---

## Non-goals

- No pretty logger inside `@zamdevio/gform-core`.
- No CAPTCHA/bypass changes.
