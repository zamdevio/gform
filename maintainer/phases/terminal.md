# Phase: Terminal UX protocols

> **Status:** drafted after auth/abort slice. Aliases shipped ([`systems/cli/aliases.md`](../systems/cli/aliases.md)); JSON envelopes after terminal basics stabilize.

**Goal:** Make the CLI feel like a modern TTY product — timers, optional live progress, clickable links, progress protocols — without abandoning print-and-go as the default.

---

## Parallel tracks

| Track | Doc | Relationship |
|-------|-----|--------------|
| **Aliases** | [`systems/cli/aliases.md`](../systems/cli/aliases.md) | Argv preprocess — **shipped** |
| **Terminal** | this file | Timers, `--live`/`--progress`, OSC-8 links, progress protocols |
| **JSON envelopes** | Wave D in [`refactor.md`](refactor.md) | After terminal basics; smoke `-j`/`-jp` per command |

Do **not** block live progress on full JSON envelopes.

---

## Already shipped (baseline)

- Listing footers: `list` / `inspect` / `auth list` / **`run`** → `cmd · ok|fail · Nms`
- SIGINT warn-before-stop + coloured warn via host logger
- Print-and-go emit → `[gform] [level] …`

---

## 1) Timers (expand)

| Work | Notes |
|------|--------|
| Shared CLI helper | One `withCommandTimer(name, fn)` (or listing.footer everywhere) |
| Cover remaining cmds | `init`, `add`, `verify`, `auth create/verify`, `clean`, `delete`, `browsers`, `doctor` |
| Core duration | BatchResult already returns `durationMs`; keep host-owned footer |

### Honest timers (pause while prompting) — **todo, i18nprune-style**

**Bug today:** commands that print a listing footer then ask `y/N` (e.g. `clean`) report `· ok · 2ms` *before* the prompt. Wall time after the human answers is ignored; footer implies the command already finished.

**Target (match i18nprune):**

1. Start timer at command entry.  
2. **Pause / hold** the clock while waiting on stdin prompts (`confirm`, `select`, `input`, Enter-to-continue).  
3. Resume after the prompt returns.  
4. Print `cmd · ok|fail · Nms` **once**, after the real end of the action (including decline/abort).

Until this lands: prefer printing the footer **after** confirms, or omit duration on prompt-heavy paths. Do **not** treat mid-command footers as final.

---

## 1b) Destructive confirms + TTY / CI policy — **todo**

Today is inconsistent: `clean` uses TTY `y/N` (default **N**) via `confirmDestructive`; `delete` / `auth delete` still require `--yes` even on TTY.

**Target (one shared host helper):**

| Mode | Behavior |
|------|----------|
| **TTY** (stdin+stdout TTY) | Interactive confirm for deletes / cleans / other destructive ops — `y/N`, default **N**. `--yes` skips the prompt. |
| **non-TTY** | No prompts. Require `--yes` (or fail with a clear message). |
| **`CI=true` / `CI=1`** (and similar: `GITHUB_ACTIONS`, etc.) | Treat as non-interactive even if something looks TTY-ish. CLI owns this gate once (reuse everywhere). |
| **`--json` / `--silent`** | Stay non-interactive for confirms (machine / quiet hosts). |

Apply to at least: `delete`, `delete --all`, `auth delete`, `clean *`, future `browsers` wipe helpers. Same helper as clean’s `confirmDestructive` (extend, don’t fork).

---

## 2) Live progress (opt-in)

**Default stays print-and-go.** No spinner by default.

| Flag | Behavior |
|------|----------|
| `--progress` / `--live` | Optional redrawing status (single line or small block) for concurrent runs |
| off | Today’s line-based emit |

Ship only after abort handling stays clean under redraw + SIGINT (already mostly there). Prefer **one** status line + worker logs below, not a full TUI.

---

## 3) Terminal protocols

| Protocol | Use |
|----------|------|
| **OSC-8 hyperlinks** | Form URLs, artifact paths, docs links in `inspect` / `run show` / list details — clickable in supporting terminals |
| **Progress (optional)** | OSC / `\r` redraw for `--live` only; never corrupt JSON mode |
| **Title (optional)** | `process.title` / OSC-0 while a batch runs (`gform run contact 2/5`) |
| **BEL** | Avoid unless user-facing hard failure and TTY |

Respect `NO_COLOR`, `--json`, `--silent`. Links degrade to plain URLs when OSC-8 unsupported (or always print raw URL + optional linked label).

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
2. Terminal: shared timers + OSC-8 links on inspect/run
3. Terminal: `--live` / `--progress` (guarded)
4. JSON envelope smoke + docs

---

## Out of scope here

- Full Ink/React TUI  
- Mutating historical artifact statuses (write-layer only going forward — `cancelled` already)  
- Changing default log style away from `[gform] [level]`
