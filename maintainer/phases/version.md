# Phase: `version` command + `$GFORM_HOME/state/version.json`

> **Draft — CLI-only.** Mirror i18nprune’s update throttle; no core engine changes beyond a `state/` path helper if useful.

**Goal:** `gform version` prints semver; `--check` queries npm `latest` for the published `gform` package; `--reset` clears the on-disk throttle. Persist under **`$GFORM_HOME/state/version.json`** (user typo: `GFORM_HOME`, not `GFOMR_HOME`).

**Peers:** `~/Tools/i18nprune/packages/cli/src/utils/update/` + `shared/home/resolve.ts` (`state/version.json`).

---

## Home layout addition

```
$GFORM_HOME/          # default XDG …/gform
  forms/
  artifacts/
  auth/
  history.jsonl
  state/              # NEW — CLI cache / throttle (not user forms)
    version.json
```

`ensureGformLayout` (or CLI-side mkdir) creates `state/` when writing version cache. **Never** treat `state/` as cleanable form data — `clean` stays artifacts/history/auth only unless we add an explicit `clean state` later (default: no).

---

## `version.json` shape (v1, i18nprune-aligned)

```ts
{
  schemaVersion: 1,
  lastAttemptMs: number,
  lastSuccessMs: number | null,
  latestRegistryVersion: string | null,
  lastError: string | null,
  registryEndpoint: string,          // e.g. https://registry.npmjs.org/gform/latest
  cliVersionWhenRecorded: string | null,
}
```

Bump `schemaVersion` on breaking shape changes; invalid/mismatched → treat as empty.

---

## CLI surface

| Invokation | Behavior |
|------------|----------|
| `gform -V` / `gform --version` | Commander built-in / thin print (keep) |
| `gform version` | Print current CLI version (human) |
| `gform version --check` | Fetch npm latest (respect throttle + opt-out env); print current vs latest + install hint if behind |
| `gform version --reset` | Delete `state/version.json`; next check is fresh |

**Env opt-out (proposed):** `GFORM_NO_UPDATE_CHECK=1` (peer: `I18NPRUNE_NO_UPDATE_CHECK`).

Optional later: automatic soft notice on other commands (i18nprune notice) — **out of v1**; v1 is explicit `version --check` only unless we want the soft notice in the same PR.

---

## Placement

- Logic: `packages/cli/src/utils/update/` (or `shared/update/`) — cache, paths, check, reset.
- Path resolve: prefer CLI using `getGformHome()` from core + `join(home, "state", "version.json")`; optional tiny `stateDir()` export from core paths for one source of truth.
- No `@zamdevio/gform-core` npm fetch — network stays in CLI host.

---

## Ordering

- After logger quiet/silent (so `--reset` / check messages respect `-q`/`-s`), or print simply until logger lands.
- Aliases: `--check` / `--reset` long-only is fine; shorts not required.
- Document under user docs when the command ships.

---

## Non-goals

- No auto-update / self-install.
- No pinning registry mirrors beyond the public npm latest URL (override later if needed).
