# Phase: `version` command + `$GFORM_HOME/state/version.json`

> **Shipped.** CLI-only. Mirror i18nprune update throttle; core only adds `stateDir` / `versionStateFile`.

**Goal:** `gform version` prints semver; `--check` queries npm `latest` for the published `gform` package; `--reset` clears the on-disk throttle. Persist under **`$GFORM_HOME/state/version.json`**.

**Peers:** `~/Tools/i18nprune/packages/cli/src/utils/update/` + `shared/home/resolve.ts` (`state/version.json`).

---

## Home layout addition

```
$GFORM_HOME/
  …
  state/              # CLI cache / throttle (not user forms)
    version.json
```

`ensureGformLayout` creates `state/`. **Never** treat `state/` as cleanable form data — `clean` stays artifacts/history/auth.

---

## CLI surface

| Invokation | Behavior |
|------------|----------|
| `gform -V` | Argv rewrite → `version` (no Commander `--version`) |
| `gform version` | Print current CLI version |
| `gform version --check` | Fetch npm latest; print current vs latest + install hint if behind |
| `gform version --reset` | Delete `state/version.json` |

**Env opt-out:** `GFORM_NO_UPDATE_CHECK=1` (also skips in `CI` / `GITHUB_ACTIONS`).

**Post-banner soft notice** (i18nprune-style): after command header, yellow `▲` `[notice]` when cached/live latest is newer than CLI — gated by `canEmit(…, 'notice')` (off under `-q` / `-s` / `--json`). Skipped on `version`. Background refresh via `ensureUpdateCacheRefreshed` (24h).

**Smoke override:** `GFORM_UPDATE_PACKAGE=i18nprune` fetches that package’s `latest` while install hints still say `gform`.

---

## Placement

- Logic: `packages/cli/src/shared/update/`
- Paths: core `stateDir()` / `versionStateFile()`
- `-V` rewrite: `packages/cli/src/argv/index.ts` (`rewriteVersionShortFlag`)
