# Phase: Terminal UX protocols

> **Status:** §1 timers + §1b confirms + OSC-8 + **`--live`** (status + hush) landed. Next: Wave D JSON smokes. Aliases: [`systems/cli/aliases.md`](../systems/cli/aliases.md).

**Goal:** Make the CLI feel like a modern TTY product — timers, optional live progress, clickable links, progress protocols — without abandoning print-and-go as the default.

---

## Parallel tracks

| Track | Doc | Relationship |
|-------|-----|--------------|
| **Aliases** | [`systems/cli/aliases.md`](../systems/cli/aliases.md) | Argv preprocess — **shipped** |
| **Terminal** | this file | Timers, `--live`, OSC-8 links, progress protocols |
| **JSON envelopes** | Wave D in [`refactor.md`](refactor.md) | After terminal basics; smoke `-j`/`-jp` per command |

Do **not** block live progress on full JSON envelopes.

---

## Already shipped (baseline)

- Listing footers: `list` / `inspect` / `auth list` / **`run`** → `cmd · ok|fail · Nms`
- SIGINT warn-before-stop + coloured warn via host logger
- Print-and-go emit → `[gform] [level] …`
- **Honest timers** — `shared/timer` (`attachWallTimer` / `duringPrompt`); clean/delete/auth delete footer once after confirm
- **Destructive confirms** — TTY y/N (default N); non-TTY / `CI` / `--json` / `--silent` require `--yes` (`confirmDestructive`)

---

## 1) Timers (expand)

| Work | Notes |
|------|--------|
| Shared CLI helper | `attachWallTimer` + `duringPrompt` (i18nprune-style) — **landed** for clean/delete/auth delete |
| Cover remaining cmds | `init`, `add`, `verify`, `auth create/verify`, `browsers`, `doctor`, … still ad-hoc `Date.now()` |
| Core duration | BatchResult already returns `durationMs`; keep host-owned footer |

### Honest timers (pause while prompting) — **landed** for destructive paths

1. Start timer at command entry (`attachWallTimer`).  
2. **Pause** while waiting on stdin prompts (`duringPrompt` around `confirm` / pickers).  
3. Resume after the prompt returns.  
4. Print `cmd · ok|fail · Nms` **once**, after the real end (including decline/abort).

Still todo: roll the same helper across remaining listing cmds; do **not** print mid-command footers before prompts.

---

## 1b) Destructive confirms + TTY / CI policy — **landed**

| Mode | Behavior |
|------|----------|
| **TTY** (stdin+stdout TTY) | Interactive confirm — `y/N`, default **N**. `--yes` skips. |
| **non-TTY** | No prompts. Require `--yes`. |
| **`CI=true` / `CI=1`** (and `GITHUB_ACTIONS`) | Treat as non-interactive. |
| **`--json` / `--silent`** | Non-interactive for confirms. |

Wired: `delete`, `delete all`, `auth delete`, `clean *`. Same helper: `confirmDestructive`.

---

## 2) Live progress (opt-in) — **landed**

**Default stays print-and-go.** No status bar unless asked.

| Mode | Flag | Behavior |
|------|------|----------|
| **Default** | (none) | Full scrolling `[gform]` lines; no status bar |
| **Live** | `--live` | One stderr status line + **hush** `info` / `step` spam; keep `warn` / `error` / `notice` (finishes + batch summary) |
| Alias | `--progress` | Same as `--live` (not a second mode) |

Gate: stderr TTY && flag && not `--json` / `-q` / `-s`. Clears the bar before printable logs; **`done()` before** post-batch CLI `id` / footer (those bypass the emit wrap). Core attaches `{ batch, runIndex, total, phase }` on batch lifecycle messages; success is a verbose progress-only tick. Fraction is `completed/total`.

---

## 3) Terminal protocols

| Protocol | Use |
|----------|------|
| **OSC-8 hyperlinks** | Form URLs, artifact paths, docs links in `inspect` / `run show` / list details — clickable in supporting terminals — **landed** (`shared/link`) |
| **Progress (optional)** | OSC / `\r` redraw for `--live` only; never corrupt JSON mode |
| **Title (optional)** | `process.title` / OSC-0 while a batch runs (`gform run contact 2/5`) |
| **BEL** | Avoid unless user-facing hard failure and TTY |

Respect `NO_COLOR`, `--json`, `--silent`. Links degrade to plain URLs when OSC-8 unsupported (or always print raw URL + optional linked label).

**OSC-8 helpers:** `packages/cli/src/shared/link/` — `linkUrl` / `linkPath` / `supportsOsc8`. Gate: TTY + known terminal (WT / iTerm / WezTerm / VTE≥50 / …) or `FORCE_HYPERLINK=1`; off under `NO_COLOR` / CI / non-TTY. Wired on inspect, run intro/show, list, init/add/restore/verify/delete, auth session, browsers list.

---

## 4) JSON envelopes (after)

Wave D: stable `-j` / `-jp` shapes for `auth`, `inspect`, `run list|show`, etc. Smoke matrix:

```bash
gform list -j
gform inspect <target> -j
gform run list -j
gform auth list -j
gform run show <id> -j
```

Pretty default via `--json-pretty` / `-jp` ([`systems/cli/aliases.md`](../systems/cli/aliases.md)).

---

## Ordering suggestion

1. Aliases preprocess — **done** ([`systems/cli/aliases.md`](../systems/cli/aliases.md))
2. Terminal: honest timers + TTY/CI deletes — **done** (this slice)
3. Terminal: OSC-8 links on inspect/run — **done** (`shared/link`)
4. Terminal: `--live` (status + hush; `--progress` alias) — **done** (`shared/progress`)
5. JSON envelope smoke + docs

---

## Out of scope here

- Full Ink/React TUI  
- Mutating historical artifact statuses (write-layer only going forward — `cancelled` already)  
- Changing default log style away from `[gform] [level]`
