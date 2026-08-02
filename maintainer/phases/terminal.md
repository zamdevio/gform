# Phase: Terminal UX protocols

> **Status:** §1 timers + §1b confirms + OSC-8 + **live worker panel (default on TTY)** landed. Opt out: `--no-live` / `-nl` (Commander `live` boolean — no false default). Cursor hide + live redraw. Help appendix: [`systems/cli/help.md`](../systems/cli/help.md). Next: Wave D JSON smokes. Aliases: [`systems/cli/aliases.md`](../systems/cli/aliases.md).

**Goal:** Make the CLI feel like a modern TTY product — timers, optional live progress, clickable links, progress protocols — without abandoning print-and-go as the default.

---

## Parallel tracks

| Track | Doc | Relationship |
|-------|-----|--------------|
| **Aliases** | [`systems/cli/aliases.md`](../systems/cli/aliases.md) | Argv preprocess — **shipped** |
| **Terminal** | this file | Timers, live worker panel, OSC-8 links, progress protocols |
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
| Shared CLI helper | `attachWallTimer` + `duringPrompt` — **landed** for clean/delete/auth delete |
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

## 2) Live progress — **landed** (default on TTY)

| Mode | Flag | Behavior |
|------|------|----------|
| **Live (default)** | (none, TTY) | One stderr **row per worker** (concurrency slots) + summary; hushes `info` / `step` / per-run finish / batch summary spam; keep `warn` / `error` |
| **Print-and-go** | `--no-live` / `-nl` | Full scrolling `[gform]` lines; no worker panel |
| Off | `--json` / `-q` / `-s` / non-TTY | No panel |

Implementation notes:

- Hide cursor while the panel is up (`\x1b[?25l`); restore on `done` / SIGINT  
- Paint: `rewindStderrForRedraw` → `\x1b[K` + width-fitted line + `\n`; heartbeat paused around clear→print→paint  
- Clamp: if `-C` > `-r`, warn and use `min(C, r)` workers  
- Final summary: slick `contact · 5× · ✓3 ✗1 …` (not “Batch done” for single runs)

Worker rows (not one row per repeat): with `-r 100 -C 5` you get **5** updating slots. Metadata: run index, phase/step, submit outcome. Summary line: `completed/total` + counts + elapsed.

Finish lines (print-and-go + any printed notice): slick `✓ 2/5  contact  (submit=ok)` — blue form, colored submit value.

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
4. Terminal: live worker panel (default TTY; `--no-live` / `-nl`) — **done** (`shared/progress`)
5. JSON envelope smoke + docs

---

## Out of scope here

- Full Ink/React TUI  
- Mutating historical artifact statuses (write-layer only going forward — `cancelled` already)  
- Changing default log style away from `[gform] [level]`
