# Paths / home

**Path today:** `packages/core/src/paths/home.ts` (`getGformHome`, `resolveGformHome`)  
**Host detect:** `packages/core/src/system/host.ts` (`detectHost`, `hostHome`, WSL helpers)  
**Phase:** [`../../phases/platform.md`](../../phases/platform.md) (companion to refactor Wave E–F)  
**User docs:** [`docs/platform.md`](../../../docs/platform.md) · [`docs/portable.md`](../../../docs/portable.md)

## Layout

```text
$GFORM_HOME/
  auth/
    active.json
    profiles/<name>/{storage.json,meta.json}
  forms/
  files/                 # operator uploads — YAML files:<name>
  artifacts/
    index.json
    <16-hex>/
  browsers/
    default.json
  cache/files/
  state/
    version.json
  history.jsonl
```

## Resolution (shipped — platform P1)

```text
GFORM_HOME  →  XDG_DATA_HOME/gform  →  native OS default
```

| Host | Native default (env unset) |
|------|----------------------------|
| Linux / WSL | `~/.local/share/gform` (WSL = **Linux** home only) |
| macOS | `~/Library/Application Support/gform` |
| Windows | `%LOCALAPPDATA%\gform` (else `~/AppData/Local/gform`) |

Tests: `packages/core/src/paths/__tests__/home.test.ts` (inject `env` / `host` / `userHome`).

## Do not confuse with `hostHome()`

`hostHome()` on WSL may resolve the **Windows** profile for **browser discovery**.  
**Data home never follows that.**

## Impurity today

`node:fs`, `node:os`, `process.env` — Wave F migrates to adapters; keep `resolveGformHome` behavior.

## Parity rules

1. Core owns defaults — no CLI fork.  
2. Env always wins.  
3. WSL data stays Linux-side.  
4. Same layout/reasons on every OS — only absolute paths differ.  
5. Update phase + user docs with behavior changes.
