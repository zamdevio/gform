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
    index.json        # list/show cache (auto-heals)
    <16-hex>/         # run or batch (+ config.yaml snapshot)
  state/
    version.json      # CLI update-check cache
  history.jsonl
```

`ensureGformLayout`, `authProfilesDir`, `formsLibraryDir`, `artifactsDir`, `stateDir`, `versionStateFile`, `newArtifactId` (via engine/artifacts), `safeSegment`.

## Impurity today

`node:fs`, `node:os`, `process.env.GFORM_HOME` / `XDG_DATA_HOME`.

## Target

Host resolves home via env adapter and passes `paths: CoreResolvedPaths` into `createCoreContext`.
