# Phase: Form config (YAML schema, show, variants)

> **Status:** P0–P2 landed. **P3 open** — form parse ([`shipped/core/parse.md`](../shipped/core/parse.md) F0–F3) complete; show + pickers + zip shipped. Ship by wave — do **not** land show + zip + pickers in one PR.

**Goal:** Form YAML is the contract humans and agents edit with confidence. Short stamped headers, clear variant rules (including **zip** persona rows), provenance for every applied default, `gform show` for “what will run,” and TTY form pickers where a missing arg should not dump usage noise. Edit `--ask` must cancel cleanly and reclaim terminal rows (shared with live-run cursor helpers).

**Not this phase:** named run presets (`safe` / `demo` / `load` / `watch`). Those stay CLI `--policy` — see [`systems/core/policies.md`](../systems/core/policies.md). Do **not** hack new product behavior into run policies when a **form variant rule** can express it.

---

## Product north star

Operator (or Cursor agent) opens `form.yaml` → sets `unique` + **zipped pools** (persona table) → `gform show` proves rows → `gform run -r N` submits with eyes-open skips. User decides; tool applies; logs say **where** each setting came from.

---

## Decisions (locked for this draft)

| Topic | Decision |
|-------|----------|
| Run presets vs form rules | Form YAML owns variants / unique / pools. `--policy` only bundles CLI-ish run flags. |
| `options.headed` / optional `options.repeat` | **Keep as form starters** (init defaults). They apply only when CLI / named policy did **not** set them. Intro **must** show provenance. |
| Silent YAML overrides | **Forbidden.** If form default applies → log/meta source. If CLI/policy wins → show that source. |
| Agent header | **Short** (≤ ~8 comment lines). Regenerated on every write. |
| `gform run` (no args) | Help only — **no** form picker. |
| Zip | Form **`variantMode: zip`** (+ equal-length pools) — **not** a run policy. |
| Edit Ctrl+C/Z | **Exit once** with clear warn — never silent re-ask. |
| Edit terminal chrome | Reclaim via **`shared/progress`** cursor/terminal (same as live run). |

---

## Provenance (headed, repeat, …)

Today `headed` in YAML confuses people (and briefly got ignored by run). Target behavior:

**Resolve order** (highest wins):

1. Explicit CLI (`--headed`, `-r`, `-C`, …)
2. Named run `--policy` defaults
3. Form YAML starter (`options.headed`, optional `options.repeat`, later soft starters)
4. Engine built-in default (headless, repeat 1, …)

**Surface it** on every run intro (and `gform show`):

```text
headed       no     · form.yaml
repeat       10     · --repeat
concurrency  5      · policy load
unique       history · Name, Email
variant      zip
```

Same idea in notices when useful: `using form.yaml options.repeat=10 (no -r on CLI)`.

Init may still write `headed: false` and (if we add it) no `repeat` until the user wants a starter. Edit `--ask` can set starters; never imply they beat `-r` / `--headed`.

---

## Zip = equal-length persona rows

**What “zip” means:** for run index `i`, every pooled field takes **slot `i`** — `name[i]` with `email[i]` with `address[i]`. One row = one persona.

```yaml
options:
  variantMode: zip
  unique:
    scope: history
    fields: [Name, Email]
steps:
  - action: text
    question: Name
    value: "fallback"
    pool: ["Ada", "Bob", "Cara"]
  - action: text
    question: Email
    value: "a@x"
    pool: ["ada@x", "bob@x", "cara@x"]
```

`-r 3` → three personas. **Unequal pool lengths → hard error** (clear message: which fields, lengths). Optional later: `zip: truncate` — not in v1.

| Mode | Behavior |
|------|----------|
| `rotate` | Per-field `(runIndex-1) % len` — can desync if lengths differ (today’s default) |
| `random` | Per-field independent random |
| `zip` | Shared index; **require** equal lengths across pooled answerable steps |

`rotate` with equal lengths already *looks* like zip; `zip` makes the contract explicit and safe for agents.

**Later sugar:** optional top-level `rows:` / `personas:` table that expands into per-step pools — nicer for agents; still compiles to the same resolver. Not required for zip v1.

---

## Short header (every write)

Stamp on `init` / `edit` save / restore / any materializing write (`formatFormYamlHeader` in core). Built from `docsPageUrl(...)` — no raw docs host strings.

```yaml
# gform form — https://thegform.pages.dev/schema
# agents — https://thegform.pages.dev/agents
# options: headed/repeat = starters (CLI/policy win); unique; variantMode rotate|random|zip
# steps: text|radio|checkbox|select|next|back|submit|pause|wait (+ pool/pools, note)
# gform verify <form>  ·  show <form>  ·  edit <form> --ask  ·  run <form>
```

Rules: ≤ ~8 comment lines; regenerate on save; one blank line before `name:`; no secrets; same text library + cwd. Links that matter for agents: **schema** (contract) + **agents** (flags/artifacts mastery).

When zip lands, refresh this stamp in the **same PR** as `agent.ts` + `docs/schema.md` / `docs/agents.md` (done in P2).

---

## Schema direction

Single Zod source: `packages/core/src/config/schema.ts` → `types/config/`. Unknown keys **reject** with path.

| Area | Plan |
|------|------|
| Identity | `name`, `url`; optional `description`, `tags[]` |
| Starters | Keep `headed`; add optional `repeat` (and only later concurrency) as **starters** with provenance |
| Variants | `variantMode: rotate \| random \| zip` |
| Unique | Keep `scope` + `fields` (independent of `-sd` / `--once`) |
| Steps | Current actions + proposals below; optional step `id` / richer `note` |
| Meta | Optional `schemaVersion` when we break |

### Step actions — keep + propose (long-run)

**Ship / keep (executable today):**

`radio` · `checkbox` · `text` · `select` · `next` · `back` · `submit` · `pause` · `wait`

**Propose next (only if engine can do them honestly):**

| Action | Why |
|--------|-----|
| `file` | Explicit soft-wall pause for Google file questions (today people abuse `pause` + note). Same assist rules — **no bypass**. |
| `date` / `time` | Common Forms widgets; better than raw `text` for locale/format. |
| `linear` / `scale` | Likert / rating questions — map to a value or pool. |
| `paragraph` | Alias or distinct from short `text` if UI differs enough to matter. |

**Do not add:** captcha-solve, login-bypass, invisible clicks that violate soft/hard walls.

**Prefer rules over new actions** when possible: zip / unique / templates (`{{i}}`) beat a zoo of one-off actions.

---

## CLI surfaces

### `gform show <form>` (new)

Resolved form the engine would run — **not** `cat`. Human listing + optional `-j`. No network (`inspect`), no execute (`run`). Missing arg → TTY form picker.

Shows: provenance-ready options, unique, variantMode, pool lengths / zip row count, step summary. For zip: print persona rows (or first N + more via `-T`).

### Form picker

| Command | No arg on TTY |
|---------|----------------|
| `gform show` | pick form |
| `gform inspect` | pick form |
| `gform run` (parent) | **help** (no picker) |
| `gform run show` | **artifact** id or TTY artifact pick — never a form picker |

Shared `pickFormName()` + `duringPrompt`. Empty library → tip `init` / `add`.

### Run intro

Always show sources for headed / repeat / concurrency / policy / unique / variant. Notices when zip/unique/`-sd`/`--once` are armed; warn on skips with reason (already started).

---

## Edit `--ask` UX (signals + terminal reclaim)

### Signals

Today Ctrl+C / Ctrl+Z often **re-prompts the same question** with no warn — feels like a reload. Wrong.

| Signal | Target |
|--------|--------|
| **SIGINT (Ctrl+C)** | Abort edit once: reclaim chrome, `[gform] [warn] edit cancelled (SIGINT)`, footer `edit · fail · Nms`, non-zero / soft cancel. **Never** re-ask the same prompt. |
| **SIGTSTP (Ctrl+Z)** | Teardown REPL chrome + `forceShowCursor` (same idea as live panel). Prefer ending the edit session cleanly over a haunted half-prompt. |

Centralize `@inquirer` behind a small prompt wrapper that maps abort → typed `EditCancelled`; one exit path at the top of `editForm` / menu loop. Every ask uses `duringPrompt` ([`terminal.md`](terminal.md) §1c).

### Terminal reclaim (reuse run helpers)

`--ask` paints multi-line inquirer UI. After each prompt (and on cancel), **reclaim** the rows it used so the next menu does not scroll forever and cancel leaves no ghosts.

**Reuse** existing live-run primitives — do **not** fork a second ANSI stack:

| Helper | Path |
|--------|------|
| `rewindStderrForRedraw` / `clearStderrLines` | `shared/progress/cursor.ts` |
| `hideCursor` / `showCursor` / `forceShowCursor` | `shared/progress/terminal.ts` |

Track lines painted → rewind/clear before the next prompt / on cancel. Always `forceShowCursor` on SIGINT/SIGTSTP/exit. Non-TTY: no reclaim.

IDE open (`edit` without `--ask`, or after ask) and init scaffold still get the short header on every write.

---

## Waves

### P0 — Header stamp + provenance + edit signal/reclaim

1. `formatFormYamlHeader()` on all YAML write paths.
2. Run resolve: form starters apply only under CLI/policy; intro shows **source**.
3. Align docs: headed/repeat are starters, not silent gods.
4. Edit `--ask`: Ctrl+C/Z → clean exit + warn; prompt wrapper + terminal reclaim via `shared/progress` ([`terminal.md`](terminal.md) §1c / §2b).

**Done:** new/saved YAML has short header; intro provenance green; Ctrl+C in `--ask` exits once with a clear log; gate clean.

### P1 — `gform show` + form pickers

1. `commands/show/` + docs/sidebar/help.
2. Shared `shared/pick` (`pickOne`) + form pickers on `show` / `inspect`; artifact picker on `run show` (optional `[id]`). Auth/browsers pickers delegate to the same core.
3. Show prints starters with provenance labels + pool length summary (zip persona rows → P2).

**Done:** no-arg show/inspect pick on TTY; `run show` artifact pick on TTY; `run` still help; non-TTY forms/artifacts require an explicit arg; `gform show` surfaces form.yaml starter provenance + pool lengths.

See [`systems/cli/pick.md`](../systems/cli/pick.md).

### P2 — Zip + schema flex

1. `variantMode: zip` + equal-length validation + tests.
2. Optional `description` / `tags` / `schemaVersion`.
3. Edit `--ask`: variant zip + unique; tip when batch unique + no `-r`.
4. Optional design note for future `rows:` / `personas:` sugar (implement only if zip pools feel clumsy) — **after show (P1)**; this is the persona-table mode operators ask agents for (`name[i]` ↔ `email[i]`).
5. **Update agent surfaces together** — `packages/cli/src/edit/agent.ts` (`formatEditorAgentPrompt`) + YAML stamp (`packages/core/src/config/header.ts` / `FORM_YAML_HEADER_LINES`) + [`docs/agents.md`](../../docs/agents.md) + [`docs/schema.md`](../../docs/schema.md): stop saying zip/persona is “coming”; document real `variantMode: zip` (and personas sugar if shipped); drop any stale cheat-sheet lines. Same PR as the schema change.

**Done:** zip errors on length mismatch; rotate/random unchanged; old YAML loads; `gform show` prints persona rows; `--variant-mode zip` + edit `--ask` zip; agent prompt + stamped header + agents/schema docs match shipped variants. Top-level `rows:` / `personas:` sugar still **later** (optional).

### P3 — Richer surface + careful new steps

1. Manifest / `run show` compact config summary.
2. Implement **one** new step action only when a real Forms gap hurts (`file` first candidate).
3. List columns for tags/unique if cheap.

---

## Soft / hard walls

Unchanged. No schema knob that bypasses challenges. `file` / assist stay human-on-TTY.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Wave checklist |
| [`terminal.md`](terminal.md) §1c / §2b | Prompt façade + edit reclaim (shared cursor helpers) |
| [`active-phase.md`](active-phase.md) | Sequencing — next product wave is this file’s **P3** (P0–P2 shipped) |
| [`parse.md`](../shipped/core/parse.md) | **Shipped** — shared FormModel parser (F0–F3) |
| [`systems/core/policies.md`](../systems/core/policies.md) | Run presets only; links here for form YAML |
| `packages/cli/src/edit/agent.ts` | Edit `--editor` agent handoff — keep in sync with variants |
| `packages/core/src/config/header.ts` | Stamped YAML header — keep in sync with agent.ts |
| `docs/agents.md` | Public agent mastery page — keep in sync with variants |
| `docs/schema.md` | Form YAML contract — keep in sync with Zod + zip |
| `docs/commands/show.md` | Show + zip persona preview |

---

## Out of scope / later

- JSON Schema export for IDEs (Zod remains truth)
- Making YAML `repeat` beat `-r` (never)
- Overloading `--policy` for zip/unique/personas
- Wave D JSON envelopes (parallel track)
