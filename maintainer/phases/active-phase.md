# Active phase

## Long arc

Runtime-agnostic core (i18nprune-style context + adapters + emit): **[`refactor.md`](refactor.md)** — execute wave-by-wave, not one PR. OS matrix: **[`ci.md`](ci.md)**.

## Recently shipped

- Naming: `@zamdevio/gform-core`, docs `thegform.pages.dev`
- Soft/hard walls: [`limits.md`](limits.md)
- CLI styling: [`../systems/cli.md`](../systems/cli.md)
- Docs lowercase + `systems/core/*` maps + `agents/` + `.cursor/rules`
- Wave A health gates + Wave B types extraction (`types/*` domains)

## Next

1. Wave B hygiene landed (`940f6ad`); CLI locked to **`verify`** only
2. [`engine.md`](engine.md) — subdir split (working tree; review before commit)
3. Wave C emit + [`logger.md`](logger.md) (CLI logger / quiet / json flags)
4. [`aliases.md`](aliases.md) — canonical `verify`; `ls`/`rm` + flag shorts (after logger globals)
5. [`version.md`](version.md) — `version --check/--reset` + `$GFORM_HOME/state/version.json`
6. [`ci.md`](ci.md) — GitHub Actions ubuntu/macOS/Windows
7. Hold publishing core / profiles runtime until after purity waves
