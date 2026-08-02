# Browser / session

**Path today:** `packages/core/src/engine/browser/`

## Responsibilities

- `launchSession` / `closeSession` / `waitUntilBrowserClosed`
- Auth: `createAuthProfile`, `verifyAuthProfile`, `profiles.ts`, `launch.ts`, `session.ts`
- Session probe: `inspectGoogleSession` → `signed_in` \| `signed_out` \| `inconclusive` (network/timeout ≠ logout)
- Meta: `lastVerifyStatus` / `lastVerifyAt` / `lastVerifiedAt` / email (verify mutates)
- Session registry for SIGINT close-all
- Optional `storageState` from active (or named) profile when `auth: true`
- Preferred launch id: `$GFORM_HOME/browsers/default.json` via `system/browsers/`
- `listBrowserTargets` / `probeBrowser` / `launchChromium({ preferId })`
- Host health: `system/doctor.ts` → `collectDoctorReport` (CLI `gform doctor`)

## Auth layout

```text
$GFORM_HOME/auth/active.json
$GFORM_HOME/auth/profiles/<name>/{storage.json,meta.json}
```

`resolveAuthProfileForUse`: explicit → active → host `whenUnresolved` callback.

## Impurity today

`node:fs`, `process.on(SIGINT|SIGTERM)`, `process.stdin`, `child_process` for `xdg-open`/`open`.

## Target

Signal / stdin / TTY / open-URL → host adapters. Auth IO via `adapters.fs`.
