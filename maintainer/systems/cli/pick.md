# Shared TTY pickers

> **Status:** P1 pickers + show enrich shipped. Deferred: edit/delete/rename form pick; restore artifact pick; zip persona rows (P2).

## Goal

One CLI primitive for “missing required target → pick from a list,” used by forms, artifacts, auth, and browsers. No silent first-item for forms/artifacts in non-TTY (scripts must pass the arg).

## Approach

Thin `pickOne` + domain wrappers (`pickFormName`, `pickArtifactId`; auth/browsers call the same core).

## Layout

```text
packages/cli/src/shared/pick/
  index.ts      # barrel
  one.ts        # pickOne (select via shared/prompt → duringPrompt)
  form.ts       # pickFormName + form chip
  artifact.ts   # pickArtifactId + artifact chip
  style.ts      # shared chip colors / duration / when
  __tests__/
```

Auth/browsers keep `commands/*/pick.ts` call-site paths; they delegate to `pickOne`.

## Non-TTY

| Domain | Policy |
|--------|--------|
| form / artifact | error + tip |
| auth / browser | keep today’s first / preferred |

## Wired pickers

| Command | Omit arg |
|---------|----------|
| `gform show [form]` | `pickFormName` |
| `gform inspect [target]` | `pickFormName` (URL still typed when given) |
| `gform run show [id]` | `pickArtifactId` |
| `gform auth activate/delete/show/verify` | `pickAuthProfile` (show/verify highlight active) |
| `gform browsers check` | `pickBrowserOpenId` |
| `gform browsers default --pick` / set without id | `pickBrowserOpenId` |

**Intentional non-pick:**

| Command | Omit behavior |
|---------|----------------|
| `gform run` | help only — never form pick |
| `gform browsers default` (no id, no `--pick`) | **show** current default |
| `gform browsers setup` | setup **catalog** |
| `gform verify` | whole library |

## Deferred (next form-pick fan-out)

| Command | Planned |
|---------|---------|
| `gform edit [form]` | `pickFormName` |
| `gform delete [target]` | form pick (not for `all`) |
| `gform rename [from] [to]` | pick `<from>` only |
| `gform restore [id]` | artifact pick |

**Locked:** `gform run` no-arg stays help — never a form picker.

## Empty tips

- Forms → `gform init` / `gform add` / `gform list`
- Artifacts → `gform run list` (or run a form first)

## TTY UX

- Numbered rows (`indexMode: "number"`) — type `1`–`9` to jump
- Viewport: **default 10**, honor Top (`-T` / `--top`) clamped to **3…15** (warn outside range); `pageSize = min(choices, want)` so short lists still fit fully
- `loop: false` — no wrap from last→first inside the window
- Long lists: inquirer keeps the pointer in the page window while rows scroll (upstream pagination — not a gform bug). Dumping the full list floods the terminal; we do not set `pageSize = choices.length`.
- Footer: `↑↓ navigate • 1-9 jump • ⏎ select`
- Domain chips: bold id/name · colored status · dim timing/source
- Wall timer: all picks use `shared/prompt` → `duringPrompt` (call sites should `attachWallTimer()` before pick)
