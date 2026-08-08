# Phase: Parse follow-ons (inspect UX + remaining chrome)

> **Status:** **W1 landed**; **W2 checkbox_grid landing** (section-smoke fixture). Open: duration live fixture; W3 image/video chrome after discussion (default **C→A**). Parallel to [`files.md`](files.md).

**Goal:** Inspect and init tell the truth about form *structure* (pages / chrome) as clearly as they do about answerable widgets. Unknown or non-fillable media degrade gracefully; we never invent fill for widgets we cannot answer.

**Not this phase:** CAPTCHA bypass; inventing `file` auto-upload; rewriting fill to follow go-to-section without an explicit product decision; zip / view (shipped).

---

## Product north star

Operator opens a multi-page UCSI-style form → `gform inspect` shows **page breaks** and **title blocks** distinctly, questions read as belonging to a section, type strip includes `section=N` / `title=N` → init scaffolds `next` between pages → tick-box grids and duration (when fixtures exist) are named, not `unknown_N`.

---

## Gaps to close

### G1 — Section presentation (detect ≠ expose well)

| Already | Gap |
|---------|-----|
| Type `8` → `section`; inspect prints `[section]` | Flat question list — no nesting / “Section N of M” framing |
| Type `6` → `title`; prints `[title]` | Easy to confuse with true page breaks (UCSI registration) |
| Types strip counts titles | Should surface `section=` / `title=` clearly; optional “pages” summary |

**Done when:** multi-section live form shows page structure at a glance; docs explain title chrome vs section page-break.

**W1 landing:** `FormInspection.pageCount` + `sectionCount` (logical pages, includes implicit page 1) + `pageNumberByItem` / `pagesFromYamlSteps`. Inspect Types: `pages=N · section=N · breaks=` when FB omits page-1 break; list paints `[section 1/n] Page 1`. `gform view` shows pages/sections from `next`+1. Docs: title (6) vs section (8).

### G2 — Checkbox grid + duration fixtures

| Item | Today | Target |
|------|-------|--------|
| Tick box grid | type 7 + multi flag → `checkbox_grid` (W2 landing, section-smoke) | named + per-row checkbox init/fill |
| Duration (time subtype) | conservative heuristic | live fixture → stable `time.subtype=duration` |

### G3 — Branch-aware `next` (optional)

Go-to-section branches are **recorded** on the model; fill still follows YAML `next` / `submit` order. Optional wave: emit / honor branch targets when operators opt in. Not required for variant smoke.

### G4 — Date / time YAML actions (optional)

Text + format notes work for many forms; dedicated `date` / `time` actions only if live smokes prove text fragile.

---

## Open discussion — image / video chrome

Google Forms can insert **image** and **video** blocks (not in the question-type dropdown as answerable fields; toolbar “Add image / Add video”).

| Option | Pros | Cons |
|--------|------|------|
| **A. Detect + list as chrome** (`image` / `video`, non-answerable) | Inspect honesty; agents see “page has media” | Need live fixtures; FB payload shape may vary |
| **B. Ignore silently** | Less surface area | Inspect under-counts page chrome; surprises when scrolling headed runs |
| **C. Detect later, never fill** | Same as A with deferred priority | Fine if we document “chrome may appear as unknown until named” |

**Recommendation:** **C then A** — stay graceful on unknown codes now; when we have a fixture, name them as non-answerable chrome (like `title`), never as fillable steps. **Do not** download or interact with media as answers.

**Open questions (resolve with a fixture before locking):**

1. Do image/video items appear in `FB_PUBLIC_LOAD_DATA_` item list with stable type codes, or only as HTML side-cars?
2. Should `questionCount` / Types strip include them, or only a Notes line (“N media chrome items”)?
3. Headed assist: any soft-wall if media overlays obscure a question? (Probably no — operator scrolls.)

Until answered: unknown codes keep degrading; no mid-batch crash.

---

## Waves (suggested)

### W0 — Spec + fixture hunt

1. Capture HTML / `FB_PUBLIC` snippets: multi-`section` form, tick-box grid, duration, image, video.
2. Lock naming in `FORM_QUESTION_TYPES` only when codes are proven.
3. Write inspect UX sketch for nested sections (CLI listing).

### W1 — Section UX

1. Inspect: page summary + clearer `[section]` / `[title]` hierarchy.
2. Init: keep `next` between sections; comments for titles.
3. Docs: inspect.md — title vs section.

### W2 — Checkbox grid + duration

1. **Checkbox grid (landing):** type 7 + per-row multi flag → `checkbox_grid`; init/check-sync per-row checkbox; fixture `section-smoke.html` (all 12 dropdown types).
2. Duration subtype tests from live fixture (still open — no duration field on section-smoke).

### W3 — Image / video (after open discussion closes)

1. Implement chosen option (default: non-answerable chrome listing).
2. Fixtures + inspect Types/Notes.

---

## Soft / hard walls

Unchanged. Media chrome is never a bypass surface. File upload stays soft-wall / human assist.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Follow-on checklist + img/video discussion |
| [`../shipped/core/parse.md`](../shipped/core/parse.md) | F0–F3 receipt (do not reopen as “active parse”) |
| [`active-phase.md`](active-phase.md) | Sequencing |
| [`policy.md`](policy.md) | Form YAML / zip / view — separate track |
| [`../systems/core/walls.md`](../systems/core/walls.md) | Soft/hard walls |

---

## Out of scope

- Auto-answering file upload / media
- Treating title blocks as sections
- Blocking variant smoke on this phase
