# Browser / session

**Path today:** `packages/core/src/engine/browser.ts`

## Responsibilities

- `launchSession` / `closeSession` / `waitUntilBrowserClosed`
- Optional `storageState` from `$GFORM_HOME/auth/google.json` when `--auth`
- `interactiveGoogleLogin` — headed sign-in + Enter to save (HITL)

## Impurity today

`node:fs`, `process.cwd()`, `process.on(SIGINT|SIGTERM)`, `process.stdin` for Enter.

## Target

- Playwright stays a core dependency (automation engine) but launch options come from ctx/opts.
- Signal / stdin / TTY → **host adapters** (`system.isTty`, `system.waitForEnter`, `system.onSignal`) so Workers/non-Node hosts do not pull Node process APIs through the root barrel.
- Auth file path IO via `adapters.fs`.
