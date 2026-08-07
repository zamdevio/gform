# Phase: Terminal UX protocols

> **Status:** §1 timers + §1b confirms + OSC-8 + **live worker panel (default on TTY)** landed. **§1c prompt façade + §2b edit reclaim/signals landed** (with [`policy.md`](policy.md) P0). Then Wave D JSON smokes. Aliases: [`systems/cli/aliases.md`](../systems/cli/aliases.md). Help: [`systems/cli/help.md`](../systems/cli/help.md).

**Goal:** Make the CLI feel like a modern TTY product — timers, optional live progress, clickable links, progress protocols — without abandoning print-and-go as the default.

---

## Parallel tracks

| Track | Doc | Relationship |
|-------|-----|--------------|
| **Aliases** | [`systems/cli/aliases.md`](../systems/cli/aliases.md) | Argv preprocess — **shipped** |
| **Terminal** | this file | Timers, live panel, OSC-8, prompt discipline |
| **Form parse / fill** | [`shipped/core/parse.md`](../shipped/core/parse.md) | **Shipped** (F0–F3) — shared FormModel; inspect/init/fill coverage |
| **Form config** | [`policy.md`](policy.md) | YAML / zip / view — **P1+ open** after form F3; edit `--ask` reclaim uses **this** file’s cursor helpers |
| **JSON envelopes** | Wave D in [`refactor.md`](refactor.md) | After terminal basics; smoke `-j`/`-jp` |

Do **not** block live progress on full JSON envelopes.

---

## Already shipped (baseline)

- Listing footers: `list` / `inspect` / `auth list` / **`run`** → `cmd · ok|fail · Nms`
- SIGINT warn-before-stop + coloured warn via host logger (run batch)
- Print-and-go emit → `[gform] [level] …`
- **Honest timers (partial)** — `shared/timer` (`attachWallTimer` / `duringPrompt`); clean/delete/auth delete + some auth prompts pause
- **Destructive confirms** — TTY y/N (default N); non-TTY / `CI` / `--json` / `--silent` require `--yes` (`confirmDestructive`)
- Live panel cursor hide + `rewindStderrForRedraw` / `forceShowCursor` on teardown

---

## 1) Timers (expand)

| Work | Notes |
|------|--------|
| Shared CLI helper | `attachWallTimer` + `duringPrompt` — **landed** |
| Cover remaining cmds | **landed** — commands attach a wall timer |
| Pause on **every** interactive prompt | **landed** — see §1c |
| Core duration | BatchResult already returns `durationMs`; keep host-owned footer |

### Honest timers (pause while prompting)

1. Start timer at command entry (`attachWallTimer`).  
2. **Pause** while waiting on stdin prompts (`duringPrompt` around **all** `@inquirer` / confirm / pickers).  
3. Resume after the prompt returns (including cancel/reject) — `finally` must resume.  
4. Print `cmd · ok|fail · Nms` **once**, after the real end (including decline/abort).

Destructive paths already pause via `confirmDestructive` → `duringPrompt`. Remaining interactive prompts go through `shared/prompt` (§1c).

---

## 1c) Honest-timer audit — **landed**

**Rule:** any time the process blocks on the operator answering a question, the active wall timer **must** be paused. No exceptions for “quick” selects.

### Known gaps (manual scan) — **closed by façade**

| Call site | Status |
|-----------|--------|
| `edit/**` (`menu` / `steps` / `pools` / `preview`) | **landed** — imports `shared/prompt` |
| `commands/auth/pick.ts` / `browsers/pick.ts` | **landed** |
| Auth create/verify | **landed** — façade + `duringPrompt` for editor |
| Future form picker (`view` / `inspect`) | Must use façade from day one ([`policy.md`](policy.md) P1) |
| Soft-wall `waitForHuman` (core) | Core has no wall timer; `run` success footer stays engine `durationMs` |

### Implementation (shipped)

1. **Prompt façade:** `packages/cli/src/shared/prompt.ts` wraps `input` / `select` / `confirm` / `checkbox` / `number` → always `duringPrompt`.
2. Grep-gate: only the façade (+ comments) import `@inquirer/prompts`.
3. `confirmDestructive` kept (already pauses).
4. Footer meaning = “active work,” not “time you spent thinking.”

### Edge cases / leaks

- Prompt throws / Ctrl+C → `finally` **resume** (verify cancel paths).
- Nested prompts → pause depth stacks (already supported).
- `run` success footer = `result.durationMs`; error path CLI clock — keep consistent or document.
- Opening `$EDITOR` after `--ask` — **pause** while the external editor is open.
- Live panel heartbeat must not touch the wall timer (keep it that way).

**Done when:** `rg "@inquirer/prompts" packages/cli/src` only hits the façade (+ tests); edit/auth/browsers pickers pause; idle at a prompt does not inflate footers.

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
| **Live (default)** | (none, TTY) | One stderr **row per worker** + summary; hushes `info` / `step` / finish spam; keep `warn` / `error` |
| **Print-and-go** | `--no-live` / `-nl` | Full scrolling `[gform]` lines |
| Off | `--json` / `-q` / `-s` / non-TTY | No panel |

Implementation notes:

- Hide cursor while the panel is up; restore on `done` / SIGINT / SIGTSTP  
- Paint: `rewindStderrForRedraw` → `\x1b[K` + width-fitted line + `\n`  
- Worker max + `-r` clamp with warn  
- Final summary: slick `contact · 5× · ✓3 ✗1 …`

Shared primitives (also for edit reclaim — [`policy.md`](policy.md)):

- `shared/progress/cursor.ts` — `clearStderrLines` / `rewindStderrForRedraw`
- `shared/progress/terminal.ts` — `hideCursor` / `showCursor` / `forceShowCursor`

---

## 2b) Edit `--ask` terminal reclaim + signals — **landed**

Product detail: [`policy.md`](policy.md) § Edit `--ask` (signals + reclaim).

| Bug | Fix |
|-----|-----|
| Ctrl+C/Z re-asks same question silently | Cancel session once; `[warn] edit cancelled (SIGINT\|SIGTSTP)`; show cursor; footer fail — **do not** rewind into the command banner |
| Esc treated as cancel / spam | Esc ≡ Back/Done in submenus; Main Esc stays + BEL |
| Prompt chrome / step listings leave blank gaps | `reclaimStdoutLines` (ANSI DL) after listings / Preview; façade `clearPromptOnDone` |
| Dirty / save unclear | Fingerprint dirty; Preview + Save only when dirty; quit receipts (`Saved` / `No changes written`) |

Do **not** duplicate ANSI helpers under `edit/`.

---

## 3) Terminal protocols

| Protocol | Use |
|----------|------|
| **OSC-8 hyperlinks** | Form URLs, artifact paths — **landed** (`shared/link`) |
| **Progress (optional)** | Live panel redraw only; never corrupt JSON |
| **Title (optional)** | `process.title` / OSC-0 while a batch runs |
| **BEL** | Soft nudge when Esc has nowhere to go (edit top-level); optional later for hard walls / destructive decline — never spam |

Respect `NO_COLOR`, `--json`, `--silent`.

---

## 4) JSON envelopes (after)

Wave D: stable `-j` / `-jp` for `auth`, `inspect`, `run list|view`, etc.

```bash
gform list -j
gform inspect <target> -j
gform run list -j
gform auth list -j
gform run view <id> -j
```

Pretty via `--json-pretty` / `-jp` ([`systems/cli/aliases.md`](../systems/cli/aliases.md)).

---

## Ordering suggestion

1. Aliases — **done**
2. Honest timers + TTY/CI deletes — **done** (partial pause coverage)
3. OSC-8 — **done**
4. Live worker panel — **done**
5. **§1c prompt façade + §2b edit cancel/reclaim** — **done** (with [`policy.md`](policy.md) P0)
6. Form parse / fill ([`parse.md`](../shipped/core/parse.md)) — **shipped**
7. Form config P1+ ([`policy.md`](policy.md)) — **next**
8. JSON envelope smoke + docs

---

## Out of scope here

- Full Ink/React TUI  
- Mutating historical artifact statuses  
- Changing default log style away from `[gform] [level]`
