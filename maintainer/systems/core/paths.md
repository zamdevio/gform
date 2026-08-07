# Paths / home

**Path today:** `packages/core/src/paths/home.ts`  
**Host detect:** `packages/core/src/system/host.ts` (`detectHost`, `hostHome`, WSL helpers)  
**Phase plan:** [`../../phases/platform.md`](../../phases/platform.md)  
**User docs:** [`docs/platform.md`](../../../docs/platform.md) · [`docs/portable.md`](../../../docs/portable.md)

## Layout

```text
$GFORM_HOME/
  auth/
    active.json
    profiles/<name>/{storage.json,meta.json}
  forms/
  artifacts/
    index.json        # list/show cache (auto-heals)
    <16-hex>/         # run or batch (+ config.yaml snapshot)
  browsers/
    default.json
  cache/files/
  state/
    version.json      # CLI update-check cache
  history.jsonl
```

Helpers: `ensureGformLayout`, `authProfilesDir`, `formsLibraryDir`, `artifactsDir`, `stateDir`, `contentCacheDir`, `versionStateFile`, `newArtifactId` (via engine/artifacts), `safeSegment`.

## Resolution today (shipped)

```text
GFORM_HOME  →  XDG_DATA_HOME/gform  →  join(homedir(), ".local", "share", "gform")
```

The final fallback is **XDG-shaped on every OS** (including macOS / Windows). CLI only calls `getGformHome()` — it must not invent a second home.

| Host | Default when env unset (today) |
|------|--------------------------------|
| Linux / WSL | `~/.local/share/gform` (WSL = **Linux** home, not `/mnt/c/Users/…`) |
| macOS | same XDG-shaped path under Unix home |
| Windows | `%USERPROFILE%\.local\share\gform` |

## Target defaults (phase platform P1)

| Host | Default when env unset |
|------|------------------------|
| Linux / WSL | `~/.local/share/gform` (unchanged; WSL stays Linux-side) |
| macOS | `~/Library/Application Support/gform` |
| Windows | `%LOCALAPPDATA%\gform` |

Precedence stays: **`GFORM_HOME` > `XDG_DATA_HOME/gform` > native default**.

## Do not confuse with `hostHome()`

`hostHome()` on WSL may resolve the **Windows** user profile (`/mnt/c/Users/…`) for **browser discovery**.  
**Data home must not follow that** — library, artifacts, and auth stay under the Linux `getGformHome()` tree.

## Impurity today

`node:fs`, `node:os`, `process.env.GFORM_HOME` / `XDG_DATA_HOME` (and later `LOCALAPPDATA` for Windows default).

## Target (refactor)

Host resolves home via env adapter and passes `paths: CoreResolvedPaths` into `createCoreContext` — see [`runtime.md`](runtime.md) / [`phases/refactor.md`](../../phases/refactor.md). Platform P1 can ship native defaults before full adapter extraction if tests lock behavior.

## Parity rules (when changing this module)

1. Core owns defaults — no CLI fork.  
2. Env always wins.  
3. WSL data never silently lands in the Windows profile.  
4. Same artifact/reason/layout contracts on every OS — only absolute path strings differ.  
5. Update phase + user docs in the same PR as behavior changes.  
6. Tests inject `GFORM_HOME`; add host-default cases when P1 lands.
