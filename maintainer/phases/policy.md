# Phase: Form config (YAML schema, view, variants)

> **Status:** P0–**P3 landed**. Form parse ([`shipped/core/parse.md`](../shipped/core/parse.md) F0–F3) complete; view + pickers + zip + `file` content system shipped. Prefer-ask shipped → [`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md). Debug shipped → [`../systems/core/debug.md`](../systems/core/debug.md).

**Goal:** Form YAML is the contract humans and agents edit with confidence. Short stamped headers, clear variant rules (including **zip** persona rows), provenance for every applied default, `gform view` for “what will run,” and TTY form pickers where a missing arg should not dump usage noise. Edit `--ask` must cancel cleanly and reclaim terminal rows (shared with live-run cursor helpers).

**Not this phase:** named run presets (`safe` / `demo` / `load` / `watch`). Those stay CLI `--policy` — see [`systems/core/policies.md`](../systems/core/policies.md). Do **not** hack new product behavior into run policies when a **form variant rule** can express it.

---

## Product north star

Operator (or Cursor agent) opens `form.yaml` → sets `unique` + **zipped pools** (persona table) → `gform view` proves rows → `gform run -r N` submits with eyes-open skips. User decides; tool applies; logs say **where** each setting came from.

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

**Surface it** on every run intro (and `gform view`):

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
# gform verify <form>  ·  view <form>  ·  edit <form> --ask  ·  run <form>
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

**P3 ships:** `file` — path-aware soft-wall step (local / remote + mime layer). See P3 checklist.

**Propose later (only if engine can do them honestly):**

| Action | Why |
|--------|-----|
| `date` / `time` | Common Forms widgets; better than raw `text` for locale/format. |
| `linear` / `scale` | Likert / rating questions — map to a value or pool. |
| `paragraph` | Alias or distinct from short `text` if UI differs enough to matter. |

**Do not add:** captcha-solve, login-bypass, Drive upload bypass, invisible clicks that violate soft/hard walls.

**Prefer rules over new actions** when possible: zip / unique / templates (`{{i}}`) beat a zoo of one-off actions.

---

## CLI surfaces

### `gform view <form>` (new)

Resolved form the engine would run — **not** `cat`. Human listing + optional `-j`. No network (`inspect`), no execute (`run`). Missing arg → TTY form picker.

Shows: provenance-ready options, unique, variantMode, pool lengths / zip row count, step summary. For zip: print persona rows (or first N + more via `-T`).

### Form picker

| Command | No arg on TTY |
|---------|----------------|
| `gform view` | pick form |
| `gform inspect` | pick form |
| `gform run` (parent) | **help** (no picker) |
| `gform run view` | **artifact** id or TTY artifact pick — never a form picker |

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

### P1 — `gform view` + form pickers

1. `commands/view/` + docs/sidebar/help.
2. Shared `shared/pick` (`pickOne`) + form pickers on `view` / `inspect`; artifact picker on `run view` (optional `[id]`). Auth/browsers pickers delegate to the same core.
3. Show prints starters with provenance labels + pool length summary (zip persona rows → P2).

**Done:** no-arg view/inspect pick on TTY; `run view` artifact pick on TTY; `run` still help; non-TTY forms/artifacts require an explicit arg; `gform view` surfaces form.yaml starter provenance + pool lengths.

See [`systems/cli/pick.md`](../systems/cli/pick.md).

### P2 — Zip + schema flex

1. `variantMode: zip` + equal-length validation + tests.
2. Optional `description` / `tags` / `schemaVersion`.
3. Edit `--ask`: variant zip + unique; tip when batch unique + no `-r`.
4. Optional design note for future `rows:` / `personas:` sugar (implement only if zip pools feel clumsy) — **after view (P1)**; this is the persona-table mode operators ask agents for (`name[i]` ↔ `email[i]`).
5. **Update agent surfaces together** — `packages/cli/src/edit/agent.ts` (`formatEditorAgentPrompt`) + YAML stamp (`packages/core/src/config/header.ts` / `FORM_YAML_HEADER_LINES`) + [`docs/agents.md`](../../docs/agents.md) + [`docs/schema.md`](../../docs/schema.md): stop saying zip/persona is “coming”; document real `variantMode: zip` (and personas sugar if shipped); drop any stale cheat-sheet lines. Same PR as the schema change.

**Done:** zip errors on length mismatch; rotate/random unchanged; old YAML loads; `gform view` prints persona rows; `--variant-mode zip` + edit `--ask` zip; agent prompt + stamped header + agents/schema docs match shipped variants. Top-level `rows:` / `personas:` sugar still **later** (optional).

### P3 — Richer surface + `file` content system

**Locked design (do not reopen without product call):**

| Topic | Decision |
|-------|----------|
| Approach | Dedicated `content/` module + emit notices (not thin `pause` rename) |
| Auto-upload | Path-aware: try `setInputFiles` when a real file input exists; else headed+TTY assist |
| Remote files | Fetch once → cache by content hash under `$GFORM_HOME/cache/files/` |
| Accept matching | Live Forms categories ∪ step `accept` (YAML overrides live); sniff mime+ext |
| Observability | verify / edit / run emit notices for fetch, cache hit/miss, form inspect, mime ok/fail |
| Artifacts | Copy used bytes to `artifacts/<id>/content/`; extend `manifest.json` `content[]`; `config.yaml` stays form snapshot |
| Surfaces | `run view` Config + Content; `run list` content chip; `gform list` tags/unique/variant |
| Prefer-ask / debug | Prefer-ask **shipped** → [`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md); debug **shipped** → [`../systems/core/debug.md`](../systems/core/debug.md) |

#### P3a — Compact surfaces (cheap)

1. **`run view` compact Config** — unique / variant / tags / headed (and other thin `effective` bits worth surfacing). Not a second `gform view` (no full persona table).
2. **`run view` / `run list` Content** — section or chip **only when** `manifest.content?.length` (or batch rollup count).
3. **`gform list` columns** — tags / unique / variantMode when set (JSON too). Data already loaded.

#### P3b — `content/` module (shared)

Layout target:

```text
packages/core/src/content/
  index.ts
  resolve.ts    # local → abs; remote → fetch + cache
  cache.ts      # $GFORM_HOME/cache/files/<hash>/ + meta
  sniff.ts      # mime from bytes + extension
  accept.ts     # normalize YAML ∪ live categories → match
  verify.ts     # shared check API (verify / edit / run preflight)
```

4. Cache key = content hash; meta records source URL, mime, bytes, etag/mtime when available.
5. All networked / mime work emits via host logger / `RunEmitter` notices (quiet/silent suppress chatter; failures always surface).
6. Paths helper: `cacheDir` / `contentCacheDir` under home; `ensureGformLayout` creates it.

#### P3c — Schema + parse + init/edit

7. Zod `action: file`: `question`; `path` **or** `url` (resolve-time); optional `pool` / `urls`; optional `accept: string[]`; optional `message` / `note`.
8. Extend FormModel / inspect parse for `file_upload` **accept/categories** when FB/DOM exposes them.
9. Init emits `action: file` (question + tip for path/url/accept) instead of skip+pause tip only.
10. Edit `--ask` ACTIONS + agent header stamp + `docs/schema.md` / `docs/agents.md` / limitations / init / verify pages in the **same** change set.
11. `pause` remains for generic manual steps (not file-specific).

#### P3d — Verify / edit use the same checks

12. `verifyForm` (and CLI `gform verify`): for each `file` step, resolve + sniff + accept match; when live accept needed, inspect form URL and **notice** that network work.
13. Edit preview / save path: validate file steps (local + remote) before write; same notices.
14. Verify output lists per-file verdicts (ok / mime mismatch / fetch fail / missing accept).

#### P3e — Run fill + artifact persistence

15. Run order for `file`: resolve → mime-check → copy into `artifacts/<id>/content/` → append `manifest.content[]` → try `setInputFiles` → assist fallback → re-probe / fail.
16. Manifest `content[]` fields (sketch): `question`, `source`, `sourceKind` (`local`\|`remote`), `path` (artifact-relative), `sha256`, `mime`, `bytes`, `accept`, `status` (`uploaded`\|`assisted`\|`failed`\|`skipped`).
17. Headless + no assist + no settable input → hard fail with tip (`--headed --assist`).
18. Soft/hard walls unchanged — **no** Drive/CAPTCHA/login bypass.

**Done when:** P3a–P3e green; typecheck/build (+ tests for content/accept/cache); docs/header/agent in sync; `policy.md` / `active-phase` / shipped README updated. Prefer-ask decision prompts and debug-phase log overhaul **not** required.

**Shipped (P3):** compact `run view` Config/Content + `gform list` tags/unique/variant; `content/` module (resolve/cache/sniff/accept/verify); `action: file`; init/edit/verify/run wiring; artifact `content/` + manifest `content[]`.

---

## Soft / hard walls

Unchanged. No schema knob that bypasses challenges. `file` may auto-set a **local file input** when Playwright can; Drive picker / login / captcha stay human-on-TTY assist.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Wave checklist |
| [`terminal.md`](terminal.md) §1c / §2b | Prompt façade + edit reclaim (shared cursor helpers) |
| [`active-phase.md`](active-phase.md) | Sequencing — P0–P3 + prefer-ask + debug shipped |
| [`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md) | **Shipped** — `-pa` decision prompts (file, browser, login, assist) |
| [`../systems/core/debug.md`](../systems/core/debug.md) | **Shipped** — `-d` breadcrumbs · live `└──` · `run.log` `DBG` |
| [`parse.md`](../shipped/core/parse.md) | **Shipped** — shared FormModel parser (F0–F3) |
| [`systems/core/policies.md`](../systems/core/policies.md) | Run presets only; links here for form YAML |
| [`systems/core/walls.md`](../systems/core/walls.md) | Soft/hard walls — file stays assist when not a plain input |
| `packages/cli/src/edit/agent.ts` | Edit `--editor` agent handoff — keep in sync with variants + `file` |
| `packages/core/src/config/header.ts` | Stamped YAML header — keep in sync with agent.ts |
| `docs/agents.md` | Public agent mastery page — keep in sync with variants + `file` |
| `docs/schema.md` | Form YAML contract — keep in sync with Zod + zip + `file` |
| `docs/commands/view.md` | View + zip persona preview |
| `docs/commands/run.md` | `run view` Config/Content; artifact `content/` |

---

## Out of scope / later

- JSON Schema export for IDEs (Zod remains truth)
- Making YAML `repeat` beat `-r` (never)
- Overloading `--policy` for zip/unique/personas
- Wave D JSON envelopes (parallel track)
- `-pa` / `--prefer-ask` decision prompts → [`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md)
- Debug `-d` breadcrumbs → [`../systems/core/debug.md`](../systems/core/debug.md)
