# Phase: Prefer-ask (`-pa` / decision prompts)

> **Status:** **PA1 landed** (file rematch + login-wall + browser-fallback). PA0 shipped. Optional **PA2** (global) not assumed. Prerequisite [`policy.md`](policy.md) **P3** shipped.

**Goal:** When the engine would otherwise **auto-decide** (pick a file source, fall back to assist, reject mime/size, spin a browser, enable assist, load auth), **ask the operator** instead of guessing or failing opaque. Flag: `-pa` / `--prefer-ask`. Start focused on **`gform run`**; optional later promotion to a global CLI default for other cmds.

**Product value:** Prefer-ask only earns its keep if **most automated decisions become user choices**. Especially for file uploads: every place run today logs `content · decide · …` and then commits (apply source, mime gate, size gate, assist fallback, skip) should become an interactive menu under `-pa`. Assist-only / headless fail paths stay honest without the flag.

**Why after P3:** P3 lands first-class `file` + `source.type` (`local` | `gdrive` | `remote`) + content resolve/mime/artifact copy + decide logs. Prefer-ask’s highest-value prompts are “use this path / fetch Drive / fetch remote / fall back to assist / skip step / abort” — those need the content layer to exist.

**Not this phase:** CAPTCHA/Drive picker bypass; replacing soft/hard walls; shipping P3 surfaces; full debug log redesign ([`debug.md`](debug.md)).

---

## Product north star

```bash
gform run survey -pa
# … mime mismatch on Resume …
# ? content · Resume · image/png ∉ accept [pdf]
#   › pick another local path
#   › try a different source (gdrive id / link / remote url)
#   › assist in browser
#   › skip (mark skipped)
#   › abort run
```

Same idea for: open headed browser?, load auth profile?, enable assist on soft wall?, retry after assist?, **auto-upload pick when several sources could apply**.

---

## Decisions (draft — lock in implementation wave)

| Topic | Lean |
|-------|------|
| Default scope | **`run` only** in v1; document path to global later |
| Flag | `-pa` / `--prefer-ask` (**TTY required**). Non-interactive → **warn + fail before** load/run (do not silently ignore). |
| Prompt façade | Reuse `shared/prompt` + reclaim ([`terminal.md`](terminal.md) §1c) |
| Cancel | Esc / Ctrl+C → clear fail footer (same as pickers) |
| CI / `--json` / `--silent` | Same as non-TTY: refuse `-pa` up front with an explicit reason |
| Relation to `--assist` | Prefer-ask can **offer** to turn assist/headed on mid-run; does not silently enable |
| Relation to `source:` | With `-pa`, **do not silently** apply yaml source on first failure — offer rematch (new path / id / link / url) before assist |

---

## Candidate decision points (run-first)

### File / content (highest value — make auto-upload picks askable)

These map 1:1 to today’s `content · decide · …` logs. Under `-pa`, each becomes a prompt:

1. **Which source to apply** — when step has no `source`, or when operator wants to override: local path vs gdrive `id:` vs gdrive `link:` vs remote `url:` vs assist-only
2. **Mime mismatch** — pick another file / change source / assist / skip / abort
3. **Size reject (`maxBytes`)** — pick smaller file / raise max / skip / abort
4. **Resolve / fetch fail** — local missing, remote HTTP fail, Drive download fail → retry other source / assist / abort
5. **No settable file input** — assist vs abort vs skip (Drive UI only)
6. **Assist result empty** — after Enter with no Selected-files chip: re-wait / skip / abort (never mark success)

### Other run forks

7. **Browser** — GUI launch failed → fall back headless? pick another browser open-id?
8. **Auth / login wall** — prompt to `--auth` / pick profile / abort
9. **Assist** — soft wall hit while assist off → enable for this wall? open headed?
10. **Unique / skip** — optional later: confirm skip reasons eyes-open

Exact menu copy lands with implementation; keep prompts short and reclaim chrome. User docs for current (non-`-pa`) behavior: [file uploads](../../docs/file-uploads.md).

---

## Waves (sketch)

### PA0 — Flag + run hook points

1. Wire `-pa` / `--prefer-ask` on `run` (help + docs).
2. Host callback / small `preferAsk(question, choices)` used only when flag + TTY.
3. Hook 1–2 high-value sites (**file assist fallback** + soft-wall without assist).
4. Non-interactive + `-pa` → **warn + fail before** form load / browser (clear reason).

**PA0 landing:** flag + argv `-pa`, CLI `createPreferAskHost`, core `preferAskChoice`, hooks in `fillFileStep` + `submitAndClassify`; refuse non-TTY/CI/json/silent up front.

### PA1 — File + auth + browser menus

4. Full file decision menu (source type / path / Drive id|link / remote url / assist / skip / abort) covering mime, size, fetch fail.
5. Login-wall and browser-fallback prompts.
6. Docs: run.md + file-uploads.md + agents + limitations; note non-TTY behavior.

**PA1 landing:** `preferAskFileResolveFail` + `onPreferAskText` rematch; login-wall enable-assist under `-pa` + headed; headed GUI fail asks before headless fallback; docs updated.

### PA2 — Optional global

7. Only if PA0–PA1 feel right: global default or other commands (edit/verify). **Not assumed.**

**Done when:** `-pa` on run asks at agreed forks (especially auto-upload decisions); non-TTY unchanged; walls still respected; gate clean.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Wave checklist |
| [`policy.md`](policy.md) P3 | Prerequisite — `file` / content / verify notices |
| User [file-uploads.md](../../docs/file-uploads.md) | Behavior map operators/agents read |
| [`debug.md`](debug.md) | Follow-on — richer logs around the same forks |
| [`terminal.md`](terminal.md) | Prompt reclaim |
| [`systems/core/walls.md`](../systems/core/walls.md) | Soft/hard walls unchanged |
| [`active-phase.md`](active-phase.md) | Sequencing |

---

## Out of scope / later

- Auto-answering prompts from a policy file (maybe later “prefer-ask profile”)
- Replacing `--policy` named presets
- Debug verbosity redesign (separate phase)
- Automating the Google Drive **picker UI** (still human assist or YAML `source.type: gdrive`)
