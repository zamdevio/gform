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

1. Engine subdirs landed (`1379461`); CLI locked to **`verify`** only
2. Wave C emit + CLI logger (working tree — review before commit)
3. [`aliases.md`](aliases.md) — `ls`/`rm`/`val` + remaining short flags via preprocess
4. (logger globals `-q/-s/-j/…` already on root; alias preprocess still pending)
5. [`version.md`](version.md) — `version --check/--reset` + `$GFORM_HOME/state/version.json`
6. [`ci.md`](ci.md) — GitHub Actions ubuntu/macOS/Windows
7. Hold publishing core / profiles runtime until after purity waves
