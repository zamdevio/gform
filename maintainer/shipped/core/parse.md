# Form parse / inspect / init / fill (shipped)

> **Receipt:** F0–F3 shipped — shared `FormModel`, inspect/init honesty, fill harden, branching metadata. Follow-ons: checkbox-grid / duration fixtures. Product next: [`../../phases/policy.md`](../../phases/policy.md) P3.

**Goal:** One shared core pipeline parses Google Forms the way the public UI exposes them — every standard field named, unknown codes handled without mid-run crashes, collect-email / risk flags truthful — so `inspect`, `init`, run preflight, and later `view` all drink from the same model. CLI is host only.

**Why before `gform view`:** View (and pickers) should describe what the engine already understands. Shipping view on top of `unknown_18` / missing collect-email flags would bake lies into the product surface.

**Not this receipt:** `variantMode: zip`, form pickers, YAML schema sugar (`description` / `tags`) — those stay [`../../phases/policy.md`](../../phases/policy.md) P1+. Named run presets stay [`systems/core/policies.md`](../../systems/core/policies.md). CAPTCHA bypass never.

---

## Product north star

Operator (or agent) hits a live form URL → shared parser builds a **`FormModel`** → inspect prints every widget correctly → init scaffolds runnable steps for every fillable type → run fills without guessing `text` for ratings/grids → unknown future type codes degrade gracefully (named `unknown_N`, skip or soft-wall) instead of aborting mid-batch.

---

## Decisions (locked)

| Topic | Decision |
|-------|----------|
| Ownership | **Core** owns parse + type map + flags + init mapping + fill handlers. CLI only fetches/renders/hosts. |
| Shared pipe | Single parser module; inspect / init / `assertInspectAllowsRun` / future view **must not** re-parse `FB_PUBLIC_LOAD_DATA_` ad hoc. |
| Standard fields | Know handler for **every** current Google Forms question / chrome type we can name (see catalog). |
| Unknown codes | Keep `unknown_${code}`; never crash mid-process; surface in inspect notes + typeCounts; add fixture when discovered. |
| Collect email | From `data-email-from-recipient-required` + `FB form[10][6]` (`1` none / `2` verified Google email / `3` typed email). |
| `data-sign-in-to-continue` | **Not** collect-email. Present on forms that still show “Not shared.” Do not gate auth on it alone. |
| Collect-email preflight | **C:** soft warn without `--auth`; **`--strict` hard-fails.** Matches file-upload posture. |
| `loginWall` | Still “cannot view form.” Separate from collect-email. |
| Title blocks (type **6**) | Non-answerable `title` (Title & description). Not checkbox grid. Skip in init; do not count as fillable questions. |
| Rating (type **18**) | `rating` — options already parse; init like linear (`radio` + pool); fill clicks labels/stars. |
| Grids | Parse **all** `item[4][i]` rows (today only `[0]`). MC grid vs checkbox grid named distinctly once fixtures confirm. |
| Soft/hard walls | Unchanged — [`systems/core/walls.md`](../../systems/core/walls.md). File upload stays soft-wall / pause. |
| Dropdown init | Scaffold **`select`**, not `radio`. |

---

## Evidence (fixtures to keep)

Live forms used to lock decisions:

| Form | Signal |
|------|--------|
| Workshop feedback | `unknown_18` = star rating 1–5; `email-from-recipient-required=false`; UI “Not shared” while signed in; `form[10][6]=1` |
| UCSI registration | `unknown_6` = title blocks (`item[4]=null`); `email-from-recipient-required=true` + “Record my email…”; `form[10][6]=2` |

Golden HTML / `FB_PUBLIC` snippets from these (and synthetic grids/date/time/file) live under core `__tests__` fixtures — do not rely on network in CI.

---

## Architecture

```text
HTML (+ optional finalUrl)
  → parseFbPublicLoadData
  → parseFormModel(html, data)     // shared — THE contract
  → FormModel
       → inspect (render / FormInspection view)
       → init (stepsFromModel)
       → run preflight (assert / warnings)
       → later: view / pickers (policy P1)
```

### Suggested layout (tree rules)

```text
packages/core/src/engine/inspect/
  parse/                 # NEW — shared pipe
    index.ts             # barrel: parseFormModel, parseFbPublicLoadData, …
    types live in types/inspect (or types/forms) — no export type from parse files
    question-types.ts    # ID → name map + helpers (or shared/constants)
    flags.ts             # HTML attrs + form[10] email mode
    items.ts             # questions / titles / sections / multi-row fields
  inspect.ts             # thin: fetch + parseFormModel + view/assert helpers
  init.ts                # stepsFromModel(FormModel) — not a second parser
```

Types stay under `packages/core/src/types/inspect/` (extend `FormInspection` / introduce `FormModel` + `FormItem` — logic imports types; no type re-exports from impl).

Constants (`QUESTION_TYPE_IDS`, collect-email mode enums) → `shared/constants/` when used by 2+ files.

---

## Type catalog (target names)

| ID | Name | Answerable | Init | Fill (wave) |
|----|------|------------|------|-------------|
| 0 | `short_text` | yes | `text` | text |
| 1 | `paragraph` | yes | `text` | text (prefer textarea) |
| 2 | `multiple_choice` | yes | `radio` | radio |
| 3 | `dropdown` | yes | **`select`** | select |
| 4 | `checkboxes` | yes | `checkbox` | checkbox |
| 5 | `linear_scale` | yes | `radio` + pool | radio / scale |
| 6 | `title` | **no** | comment only | skip |
| 7 | `grid` (MC grid) | yes / row | one step per row | per-row radio |
| 7† | `checkbox_grid` | yes / row | one checkbox step per row | per-row checkbox |
| 8 | `section` | page break | `next` between pages | next |
| 9 | `date` | yes | `date` or text+note | date wave |
| 10 | `time` (+ duration subtype) | yes | `time` / detect duration | time wave |
| 13 | `file_upload` | soft-wall | skip + pause tip | pause / optional `file` |
| 18 | `rating` | yes | `radio` + pool | radio / star |
| ? | image / video chrome | no | skip | skip |
| other | `unknown_N` | maybe | text or skip + note | degrade; never crash |

† Same FB type code as MC grid; multi-select flag on each field → derived name `checkbox_grid`.

`questionCount` / inspect “Questions” list: **answerable + section markers** as today; **exclude** pure `title` / media chrome from fillable counts (still list them clearly, e.g. `[title]`).

---

## Collect email & related flags

| Flag | Source | Behavior |
|------|--------|----------|
| `collectEmail` | `data-email-from-recipient-required === "true"` (cross-check `form[10][6] > 1`) | inspect flag; run warn / `--strict` fail if no `--auth` |
| `collectEmailMode` | `form[10][6]`: `1` none · `2` verified · `3` responder input | detail line / notes |
| `looksLoginWall` | existing HTML heuristics | hard for view; unchanged |
| `signInToContinue` | optional raw attr for debug — **not** an auth gate alone | do not treat as collect-email |
| file / captcha / closed / alreadyResponded / bot | existing + `data-has-file-upload-item` where useful | unchanged walls |

Synthetic “email chrome” is **not** a normal YAML text step when mode is verified Google email — operator uses `--auth` / profile. Document that.

---

## Gaps & leaks (must close in this phase)

Parser / model:

1. Incomplete `QUESTION_TYPES` (`6`, `18`, …) → `unknown_*`
2. Only `item[4][0]` parsed — grids lose rows
3. Collect-email note claims “NOT exposed” — **false**; fix flags + drop lying note
4. No golden fixtures / parser unit tests
5. Branching (`option → next page id`) ignored — record on model even if fill stays linear at first
6. Short-text validation hints (email/number/regex) not surfaced
7. `questionCount` vs title blocks inconsistency

Init / fill:

8. Dropdown scaffolded as `radio`
9. Rating / unknown → `text` (broken)
10. Linear “lucky” radio — no dedicated verification
11. Grid → `text` (broken)
12. Date / time → fragile text
13. Paragraph vs short on same page — first textbox risk
14. File only via manual `pause`
15. Shuffle / option order — fill by **visible label**, not index

Runtime / product:

16. Mid-batch crash on unexpected widget — unknown must soft-degrade
17. Org-restrict / limit-to-1 — still indirect (`loginWall` / `alreadyResponded`); don’t invent named flags without evidence

---

## Waves

### F0 — Shared `FormModel` pipe + type map + email flags — **landed**

1. Extract parse into `engine/inspect/parse/`; `inspectFormUrl` / init / assert call it.
2. Map `6 → title`, `18 → rating`; keep unknown fallback.
3. Flags: `collectEmail`, `collectEmailMode`; stop claiming collect-email is undetectable.
4. Fixtures from feedback + registration forms; unit tests for parse + flags.
5. Inspect CLI renders new types/flags (host only).
6. Bridge: init skips `title`; scaffolds `rating` like linear (full init honesty remains F1).

**Done:** `gform inspect` on those two URLs shows `rating` / `[title]`, collect-email yes/no; no `unknown_6` / `unknown_18` for those cases; gate green.

### F1 — Init mapping honesty — **landed**

1. `stepsFromInspection`: rating + linear → `radio` + pool; **dropdown → `select`**; title skip; file → skip + pause tip.
2. Grid: parse **all** `item[4][i]` into `rows`; scaffold one radio step per row (`Title — row label`).
3. Date/time: text scaffold + format notes (dedicated actions remain F2/F3).

**Done:** init YAML uses `select` for dropdowns; ratings keep radio pools; titles are comments; gate green.

### F2 — Fill handlers (standard answerable set) — **landed**

1. Harden radio fill for linear / rating (radio, aria-label, text, rating button).
2. Dropdown `select` end-to-end (clearer option miss errors).
3. Text fill also targets date/time/spinbutton inputs (no new YAML actions yet).
4. Grid rows: `Parent — Row` title split + row-scoped click; fill soft-wall on headed+assist (no mid-batch uncaught when assist can pause).
5. Collect-email preflight policy **C** (F0) + unit coverage.

**Done:** fill path hardened; `--strict` without `--auth` fails collect-email; assist soft-degrades failed fills.

### F3 — Deeper parse + remaining chrome — **landed** (with follow-ons)

1. Go-to-section **branches** recorded on `InspectQuestion` / rows (fill still linear YAML).
2. `time.subtype` hook for duration (conservative detection; live duration fixture still owed).
3. Docs: inspect / init / limitations / repeat updated for FormModel types + collect-email.
4. Checkbox-grid / image-video chrome: still `unknown_N` until a live fixture lands — graceful, not crashing.
5. Un-hold [`policy.md`](../../phases/policy.md) P1.

**Done:** form parse phase complete for current catalog; policy P1 unblocked.

### Follow-ons → [`../../phases/parse.md`](../../phases/parse.md)

- Section inspect UX — **W1 landed** (`pageCount`, `[section i/n]`)
- Live checkbox-grid + duration fixtures → name + init/fill (W2 — need FB capture)
- Image / video chrome — **open discussion** in phases/parse.md (default: name as non-answerable later)
- Branch-aware `next` automation (optional)
- Dedicated `date` / `time` YAML actions if text remains fragile

---

## Soft / hard walls

Unchanged. No schema or parser knob bypasses challenges. Collect-email nudges `--auth`; file upload stays human assist.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Active parse / fill coverage checklist |
| [`active-phase.md`](../../phases/active-phase.md) | Points here as current product wave |
| [`policy.md`](../../phases/policy.md) | **On hold** — P1+ after F3 |
| [`terminal.md`](../../phases/terminal.md) | Prompt façade for future pickers |
| [`systems/core/walls.md`](../../systems/core/walls.md) | Soft/hard walls |
| [`systems/core/engine.md`](../systems/core/engine.md) | Engine map — update when parse subdir lands |
| `docs/commands/inspect.md` / `init.md` | User docs with F0–F3 |

---

## Out of scope / later

- `gform view` + form pickers ([`policy.md`](../../phases/policy.md) P1)
- `variantMode: zip` (policy P2)
- JSON Schema export for IDEs
- CAPTCHA / login bypass
- Guaranteeing survival after owner redesigns the form
