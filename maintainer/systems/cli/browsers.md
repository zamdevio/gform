# CLI — `browsers`

Top-level command (short `br`; silent backcompat `browser`) for host launch-target discovery, preferred Playwright browser, and guided setup.

## Subcommands

| Cmd | Role |
|-----|------|
| `browsers` (no subcmd) | Rich help (same pattern as `auth`) |
| `browsers list` | Inventory: host, paths, ready/found/missing, ★ default |
| `browsers check [id]` (`test`) | Headless launch+close probe |
| `browsers default [id]` | Show / set preferred id |
| `browsers default --pick` | TTY picker to set |
| `browsers default --clear` | Back to auto discovery |
| `browsers setup` | Setup **catalog** for this host/arch |
| `browsers setup <id>` | Plan + confirm (+ optional run) for one id |

Ids: `chrome` · `brave` · `msedge` · `chromium` · `playwright`

## Persistence

```text
$GFORM_HOME/browsers/default.json
```

## Auth wiring

1. `auth create --open <id>` — one-shot (required available on non-TTY)  
2. else saved `browsers default` — logged as `Using browsers default → …`  
3. else auto chain Chrome → Brave → Edge → Chromium → Playwright  

`--default-browser` opens the login URL in the **OS** default browser as a reference only (cookies do not transfer). Deprecated alias: `--system-browser`.

## Setup plans (core)

`listBrowserSetupPlans` / `getBrowserSetupPlan` — pure plans; CLI executes:

| Action | When |
|--------|------|
| `noop-ready` | Already Playwright-ready |
| `install-linux-chrome-deb` | linux/wsl amd64 + chrome missing **or** WSL Windows `.exe` only (`found`) |
| `install-playwright-chromium` | `npx playwright install chromium` |
| `manual` | brave/msedge/chromium / native Win/mac Chrome download |
| `unsupported` | e.g. Chrome .deb on non-amd64 |

Flags: `--yes` (non-interactive install), `--force` (reinstall even if ready), `--print-only` (never run).

No `browsers add` — WSL prefers Linux bins over `/mnt/c` `.exe`; after `.deb` install, `list` picks `/usr/bin/google-chrome` automatically.

**WSL note:** Windows browser paths under `/mnt/c/…` show as `found`, not `ready`. Setup installs a **Linux** Chrome so CDP works.

## Core

- `listBrowserTargets` / `probeBrowser` / `setDefaultBrowserId`  
- `listBrowserSetupPlans` / `getBrowserSetupPlan`  
- Launch: `launchChromium({ preferId, requirePreferId })`  
