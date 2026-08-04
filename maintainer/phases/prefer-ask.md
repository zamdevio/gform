# Phase: Prefer-ask (`-pa` / decision prompts)

> **Status:** **Draft** — parked. **Do not start** until ready; prerequisite [`policy.md`](policy.md) **P3** (`file` content system) has **shipped**. Sequencing: **next product wave** after P3 — see [`active-phase.md`](active-phase.md).

**Goal:** When the engine hits an applicable fork (file upload path, browser to spin up, login/auth, assist on/off, headed vs headless recovery), **ask the operator** instead of guessing or failing opaque. Flag: `-pa` / `--prefer-ask`. Start focused on **`gform run`**; optional later promotion to a global CLI default for other cmds.

**Why after P3:** P3 lands first-class `file` + content resolve/mime/artifact copy. Prefer-ask’s highest-value prompts are “use this path / fetch remote / fall back to assist / skip step” — those need the content layer to exist.

**Not this phase:** CAPTCHA/Drive bypass; replacing soft/hard walls; shipping P3 surfaces; full debug log redesign ([`debug.md`](debug.md)).

---

## Product north star

```bash
gform run survey -pa
# … mime mismatch on Resume …
# ? content · Resume · image/png ∉ accept [pdf]
#   › pick another file
#   › assist in browser
#   › skip (mark skipped)
#   › abort run
```

Same idea for: open headed browser?, load auth profile?, enable assist on soft wall?, retry after assist?.

---

## Decisions (draft — lock in implementation wave)

| Topic | Lean |
|-------|------|
| Default scope | **`run` only** in v1; document path to global later |
| Flag | `-pa` / `--prefer-ask` (TTY required; non-TTY → ignore or error — decide in wave) |
| Prompt façade | Reuse `shared/prompt` + reclaim ([`terminal.md`](terminal.md) §1c) |
| Cancel | Esc / Ctrl+C → clear fail footer (same as pickers) |
| CI / `--json` / `--silent` | No interactive asks; keep today’s fail/tip behavior |
| Relation to `--assist` | Prefer-ask can **offer** to turn assist/headed on mid-run; does not silently enable |

---

## Candidate decision points (run-first)

1. **File / content** — mime mismatch; remote fetch fail; no settable input → assist vs abort vs alternate path
2. **Browser** — GUI launch failed → fall back headless? pick another browser open-id?
3. **Auth / login wall** — prompt to `--auth` / pick profile / abort
4. **Assist** — soft wall hit while assist off → enable for this wall? open headed?
5. **Unique / skip** — optional later: confirm skip reasons eyes-open

Exact menu copy lands with implementation; keep prompts short and reclaim chrome.

---

## Waves (sketch)

### PA0 — Flag + run hook points

1. Wire `-pa` / `--prefer-ask` on `run` (help + docs).
2. Host callback / small `preferAsk(question, choices)` used only when flag + TTY.
3. Hook 1–2 high-value sites (file assist fallback + soft-wall without assist).

### PA1 — File + auth + browser menus

4. Full file decision menu (path / assist / skip / abort).
5. Login-wall and browser-fallback prompts.
6. Docs: run.md + agents + limitations; note non-TTY behavior.

### PA2 — Optional global

7. Only if PA0–PA1 feel right: global default or other commands (edit/verify). **Not assumed.**

**Done when:** `-pa` on run asks at agreed forks; non-TTY unchanged; walls still respected; gate clean.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Wave checklist |
| [`policy.md`](policy.md) P3 | Prerequisite — `file` / content / verify notices |
| [`debug.md`](debug.md) | Follow-on — richer logs around the same forks |
| [`terminal.md`](terminal.md) | Prompt reclaim |
| [`systems/core/walls.md`](../systems/core/walls.md) | Soft/hard walls unchanged |
| [`active-phase.md`](active-phase.md) | Sequencing |

---

## Out of scope / later

- Auto-answering prompts from a policy file (maybe later “prefer-ask profile”)
- Replacing `--policy` named presets
- Debug verbosity redesign (separate phase)
