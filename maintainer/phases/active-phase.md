# Active phase

## Long arc

Runtime-agnostic core (i18nprune-style context + adapters + emit): **[`refactor.md`](refactor.md)** — execute wave-by-wave, not one PR.

## Recently shipped

- Naming: `@zamdevio/gform-core`, docs `thegform.pages.dev`
- Soft/hard walls: [`limits.md`](limits.md)
- CLI styling: [`../systems/cli.md`](../systems/cli.md)
- Docs lowercase + `systems/core/*` maps + `agents/` + `.cursor/rules`

## Next

1. **Wave A** health gates — landed (vitest / knip / madge + type skeletons); commit if not yet
2. Start **Wave B** (types extraction) per [`refactor.md`](refactor.md)
3. Hold publishing core / profiles runtime until after purity waves
