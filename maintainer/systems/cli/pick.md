# Shared TTY pickers

> **Status:** Form + artifact pick fan-out complete (incl. edit/delete/rename/restore). Zip persona rows shipped with policy P2 (`gform view`).

## Goal

One CLI primitive for “missing required target → pick from a list,” used by forms, artifacts, auth, and browsers. No silent first-item for forms/artifacts when non-interactive (scripts / CI must pass the arg).

## Approach

Thin `pickOne` + domain wrappers (`pickFormName`, `pickArtifactId`; auth/browsers call the same core).

Interactive gate: same as destructive confirms — TTY **and** not `CI` / `GITHUB_ACTIONS` / `--json` / `--silent`.

## Layout

```text
packages/cli/src/shared/pick/
  index.ts      # barrel
  one.ts        # pickOne (select via shared/prompt → duringPrompt)
  cancel.ts     # PickCancelled (Esc → fail footer with timer last)
  form.ts       # pickFormName + form chip
  artifact.ts   # pickArtifactId + artifact chip
  style.ts      # shared chip colors / duration / when
  pageSize.ts   # Top 3…15 viewport
  __tests__/
```

Auth/browsers keep `commands/*/pick.ts` call-site paths; they delegate to `pickOne`.

Esc / soft cancel throws **`PickCancelled`**; `runCli` prints the clear error then the command fail footer (timer last). Titles include list totals (`Select form · N`).

## Non-interactive

| Domain | Policy |
|--------|--------|
| form / artifact | error + tip |
| auth / browser | keep today’s first / preferred |

## Wired pickers

| Command | Omit arg |
|---------|----------|
| `gform view [form]` | `pickFormName` |
| `gform inspect [target]` | `pickFormName` (URL still typed when given) |
| `gform edit [form]` | `pickFormName` |
| `gform delete [target]` | `pickFormName` (`all` stays typed) |
| `gform rename [from] [to]` | pick `<from>`; one arg = new name |
| `gform run view [id]` | `pickArtifactId` |
| `gform run delete [id]` | `pickArtifactId` |
| `gform restore [id]` | `pickArtifactId` |
| `gform auth activate/delete/view/verify` | `pickAuthProfile` (view/verify highlight active) |
| `gform browsers check` | `pickBrowserOpenId` |
| `gform browsers default --pick` / set without id | `pickBrowserOpenId` |

**Intentional non-pick:**

| Command | Omit behavior |
|---------|----------------|
| `gform run` | help only — never form pick |
| `gform browsers default` (no id, no `--pick`) | **print** current default |
| `gform browsers setup` | setup **catalog** |
| `gform verify` | whole library |

**Locked:** `gform run` no-arg stays help — never a form picker.

## Empty tips

- Forms → `gform init` / `gform add` / `gform list`
- Artifacts → `gform run list` (or run a form first)

## TTY UX

- Prompt title includes the list total — `Select artifact · 12` (all `pickOne` callers)
- Numbered rows (`indexMode: "number"`) — type `1`–`9` to jump
- Viewport: **default 10**, honor Top (`-T` / `--top`) clamped to **3…15** (warn outside range); `pageSize = min(choices, want)` so short lists still fit fully
- `loop: false` — no wrap from last→first inside the window
- Long lists: inquirer keeps the pointer in the page window while rows scroll (upstream pagination — not a gform bug). Dumping the full list floods the terminal; we do not set `pageSize = choices.length`.
- Footer: `↑↓ navigate • 1-9 jump • ⏎ select`
- Domain chips: bold id/name · colored status · dim timing/source
- Wall timer: all picks use `shared/prompt` → `duringPrompt` (call sites should `attachWallTimer()` before pick)
