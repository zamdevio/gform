# Paths / home

**Path today:** `packages/core/src/paths/home.ts`

## Layout

```text
$GFORM_HOME/          (default: $XDG_DATA_HOME/gform or ~/.local/share/gform)
  auth/
    active.json
    profiles/<name>/{storage.json,meta.json}
  forms/
  artifacts/
  history.jsonl
```

`ensureGformLayout`, `authProfilesDir`, `formsLibraryDir`, `artifactsDir`, `stampId`, `safeSegment`.

## Impurity today

`node:fs`, `node:os`, `process.env.GFORM_HOME` / `XDG_DATA_HOME`.

## Target

Host resolves home via env adapter and passes `paths: CoreResolvedPaths` into `createCoreContext`.
