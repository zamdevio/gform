# Phase: Central shared layers (FormModel / gates / host pipes)

> **Status:** **Draft** — discussion lock, not the next product wave. Product next remains [`policy.md`](policy.md) P3; parse follow-ons in [`parse.md`](parse.md). Schedule when those are idle or as a purity wave alongside [`refactor.md`](refactor.md).

**Goal:** One rich **shared contract** for facts that many ops already re-derive: live form shape, risk gates, page readiness, soft/hard walls, resolved answers. Inspect, init, run preflight, show, verify, and later export/doctor drink from the same modules instead of each re-parsing HTML or reinventing “is this page fillable?”

**Why now (idea):** `inspect` said `loginWall: no` while run hit “Sign in to continue”; fill soft-walled on a question the YAML already knew. Shared gates + a shared interactive page probe would have failed closed once with a clear reason. Same pattern will keep biting as we add zip/show/export.

**Not this phase:** CAPTCHA bypass; inventing fill for media; merging CLI listing into core; one giant god-object.

---

## Product north star

```text
HTML / session page
  → parseFormModel          (already shared — shipped)
  → FormGates / pageProbe   (NEW — login · closed · already · chrome-only · ready)
  → FormSession snapshot    (optional cache for one op)
       → inspect render
       → init scaffold
       → run probePageGates + auto-next chrome pages
       → show / verify (when they need live facts)
```

Operator never sees three different stories for the same wall.

---

## What is already central

| Layer | Home today | Shared? |
|-------|------------|---------|
| `FormModel` / question types | `engine/inspect/parse` | yes (F0–F3) |
| Zod form YAML | `config/schema` | yes |
| Soft/hard walls messages | `engine/submit/walls` | partial |
| Run emit | `shared/run` | yes |
| Paths / home | `paths` | yes |

## What is still duplicated / divergent

| Concern | Today | Target |
|---------|-------|--------|
| Login / sign-in-to-continue | inspect HTML heuristics ≠ run `probePageGates` body text (fixed partially) | **one** `detectGates(html \| pageText \| url)` |
| Page ready / chrome-only Next | ad hoc in fill assist | `pageProbe` in shared run/inspect helpers |
| Assist pause UX | logger + stdin | host hook later; same pause event shape for live panel |
| Branch / section map | on model, unused by fill | optional section cursor (parse.md W3 adjacent) |
| **Artifact listing** | `listArtifactEntries` in core, but `run list` / `clean` preview / pickers each format & filter their own way | **one** shared list/query surface (filters, sort, status/reason projection) consumed by CLI cmds + any core ops that need “what’s on disk” — present differently, same source rows |
| **History query** | `readHistory` + ad hoc filters in unique / clean / form `ls` counts | shared history view helpers (by form, fingerprint, artifact id) |
| **Reason / status presentation** | CLI `shared/reason` + status colors duplicated vs clean preview | optional shared “present artifact row” helpers (or keep CLI-only paint; core stays data) |

Open to add more rows here as we notice duplicated listing / index / protect logic.

---

## Open design questions

1. **Lifetime of a snapshot** — per-command only, or short TTL cache keyed by URL+auth profile?
2. **Page vs HTML gates** — fetch HTML (inspect) vs live Playwright body (run). Shared *logic*, different *inputs*.
3. **Auto-next policy** — only chrome-only pages (no answer controls), never skip a page that has inputs. Locked for v1 of this phase.
4. **Where it lives** — prefer `packages/core/src/engine/form/` or `shared/form/` (gates + probe); types in `types/form` / `types/inspect`. Follow [`../agents/tree.md`](../agents/tree.md).

---

## Waves (suggested)

### C0 — Gate function unification
Extract login/closed/already/bot heuristics used by inspect + run into one pure module; both call sites thin.

### C1 — Live `pageProbe`
`hasAnswerControls` / `isChromeOnly` / `waitUntilInteractive` shared; run fill + optional inspect headed path use it.

### C2 — Assist pause contract
Stable `assistPause` / `assistResume` emit fields (started with human waiter UX); document for CLI live panel + future host adapters.

### C3 — Optional FormSession
Only if C0–C2 still leave inspect/run disagreeing in the wild.

### C4 — Shared artifact / history listing (open module slot)
Centralize “list artifacts / query history” so `run ls`, `clean` preview, TTY pickers, and core ops (unique collision scans, restore, delete protect) share one query layer — same rows, different presentation/filters. Same pattern for other listable system parts we keep rediscovering (auth profiles, browser targets already closer). Do **not** merge CLI paint into core; core returns structured entries, hosts style them.

---

## Soft / hard walls

Unchanged product rules. Centralization must not weaken hard walls or invent bypasses.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Centralization checklist |
| [`parse.md`](parse.md) | Section UX / img-video — complementary |
| [`../shipped/core/parse.md`](../shipped/core/parse.md) | FormModel receipt |
| [`../systems/core/walls.md`](../systems/core/walls.md) | Soft/hard walls |
| [`refactor.md`](refactor.md) | Adapter / purity waves |

---

## Out of scope

- Moving CLI **paint**/pick widgets into core (shared **data** listing is in scope for C4; chalk stays in CLI)
- Replacing Zod YAML with a second schema language
- Auto-next across pages that still have unanswered controls
