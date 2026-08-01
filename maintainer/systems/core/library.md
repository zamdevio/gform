# Library / clean

**Path today:** `packages/core/src/engine/library.ts`

| Op | Role |
|----|------|
| `addFormToLibrary` | Validate + copy into `$GFORM_HOME/forms` |
| `renameForm` | Library + optional cwd twin |
| `verifyForm` | Zod check via lookup |
| `deleteLibraryForm` / `deleteAll…` | Library only |
| `cleanArtifacts` / `cleanHistory` / `cleanAuth` | Generated data only |

## Target

Become `runAdd` / `runRename` / `runVerify` / `runDelete` / `runClean*` under `src/<op>/run.ts` with shared `CoreContext`.
