# Prefer-ask (`-pa` / `--prefer-ask`)

Shipped on **`gform run`** (PA0–PA1). Optional global (PA2) not assumed.

When the engine would auto-decide (file source / rematch, assist fallback, soft wall, login wall, headed→headless browser fallback), **ask the operator** instead of guessing.

## Flags

| Flag | Role |
|------|------|
| `-pa` / `--prefer-ask` | Interactive decision menus |
| `-H` / `--headed` | Required for prefer-ask / keep-open to take effect |
| `-ko` / `--keep-open` | Leave browser open after finish (headed only) |

**Headless:** `-pa` or `-ko` without effective headed mode → **`[warn]` + ignore** for that run (suggest `--headed` / `-H` or headed policy `demo`\|`watch`). Run continues.

**Non-TTY / CI / `--json` / `--silent` + `-pa`:** **warn + refuse before** form load / browser (do not silently ignore).

## Hook points

| Id | When |
|----|------|
| `file-assist-fallback` | Auto file path failed / assist-only |
| `file-resolve-fail` | Mime / size / fetch fail → rematch menu |
| `soft-wall-enable-assist` | Soft wall while assist off (headed) |
| `login-wall` | Login wall without `--auth` (headed) |
| `browser-headed-fallback` | Headed GUI launch failed → ask before headless |

Rematch free-text: `onPreferAskText` (`file-local-path` / `file-gdrive-id` / `file-gdrive-link` / `file-remote-url` / `file-max-bytes`).

## Code map

| Piece | Path |
|-------|------|
| Argv `-pa` / `-H` / `-ko` | `packages/cli/src/shared/constants/argv.ts` |
| Host prompts | `packages/cli/src/shared/prefer-ask.ts` |
| Non-TTY gate | `packages/cli/src/shared/confirm.ts` → `preferAskBlockedReason` |
| Headless ignore | `packages/cli/src/commands/run/index.ts` (after `resolveBatchOverrides`) |
| Core choice / text | `packages/core/src/engine/run/prefer-ask.ts` |
| File rematch | `packages/core/src/engine/run/actions.ts` |
| Login / CAPTCHA probe | `packages/core/src/engine/run/runner.ts` |
| Soft wall | `packages/core/src/engine/submit/submit.ts` |
| Browser fallback | `packages/core/src/engine/browser/launch.ts` |

## User docs

[run](../../../docs/commands/run.md) · [file-uploads](../../../docs/file-uploads.md) · [agents](../../../docs/agents.md) · [limitations](../../../docs/limitations.md) · [aliases](aliases.md)

## Later (not assumed)

- PA2: global default / other commands (edit/verify)
- Prefer-ask profile that auto-answers menus
- Deeper fork breadcrumbs when `-d` is on → [`../../systems/core/debug.md`](../../systems/core/debug.md)
