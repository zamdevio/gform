# Edge cases — solved

Cases gform already detects, retries, or fails with a useful tip. Not a guarantee that Google never changes the DOM — a record of what we hardened after real runs.

Related: [unsolved](./unsolved.md) · [limitations](../limitations.md)

## Choices that do not stick (checkbox / radio)

**Symptom:** Next does nothing; later steps say `Question not found` for a question on the *next* section. Screenshot still shows the prior page with “This is a required question.”

**Cause:** Headless click toggled the control briefly (or missed) so `aria-checked` never stayed `true`. Required validation blocked Next. Auto-next then burned advances looking for the wrong title.

**Handled:**

- Click / Space retries until `aria-checked` sticks (`ensureChoiceOn`)
- Explicit `next` waits for a page change or throws on required-field errors
- Auto-next stops when the page did not advance or required errors are visible
- “Question not found” messages mention a stuck prior field when validation text is present

**Recover:** Re-run. If it still fails, use `--headed` (`-H`) and fix the highlighted field, or correct the YAML value / label.

## Paint race after Next

**Symptom:** Intermittent `Question not found` right after a successful section change; re-run succeeds with no YAML change.

**Cause:** DOM / headings not painted yet when the next step looks for the question.

**Handled:** Short settle wait (`waitForQuestionPaint`) before chrome-only Next or capped auto-next seek.

## Chrome-only title page

**Symptom:** Form opens on a title / description page with no questions; first answer step fails until someone clicks Next.

**Handled:** One auto-Next when the page has **no** answer controls (`tryChromeOnlyNext`).

**Guard:** Answer-control detection includes text, choice, dropdown, **spinbutton** (time), date/time/file inputs, and Add file chrome — so a date-only or file-only section is not treated as chrome-only.

## Multi-section seek

**Symptom:** YAML order matches the happy path, but an intermediate title page or skipped chrome page hides the next question.

**Handled:** Capped auto-next seek (5 advances) while looking for the question; stops on required errors or a Next that does not change the page.

**Not the same as:** Branching (go-to-section). Fill still follows your YAML `next` order — see [unsolved](./unsolved.md).

## Dropdown stickiness

**Symptom:** Select looks clicked but the value does not stick under headless — e.g. wanted `Option 1`, verify sees `Option 2`.

**Cause:** ArrowDown from a **stale** previously selected index (relative keyboard), not from the top of the list.

**Handled:**

- Prefer keyboard from Home / top, then ArrowDown to absolute index
- Retry with force-click on `[data-value=…]`
- Relative Arrow only as a last attempt after re-open
- Fail if `aria-selected` still mismatches

## Submit confirmation (not URL alone)

**Symptom:** Run says `submit=ok` / `formResponse` URL, but the form **Responses** tab still shows 0.

**Handled:**

- Classify `ok` only when confirmation copy is present (`Your response has been recorded`, `Submit another response`, …) — not from the `/formResponse` URL alone
- Still landing on `/formResponse` while the body paints → keep polling until copy or timeout

**Also check (operator):** open **Share** / **Get link** (responder URL) from the editor and confirm it matches the YAML `url` (`/forms/d/e/…/viewform`). Same title is not enough if you duplicated the smoke form. `gform inspect <form> -A` shows the published entry id; the editor address bar uses a different document id (`/forms/d/<docId>/edit`).

## Time (Hour + Minute)

**Symptom:** Filling a clock string into one textbox fails on Forms’ separate Hour / Minute widgets.

**Handled:** Parse `HH:MM` and fill labeled Hour and Minute controls (`fillFormsTime`).

## Date (Month + Day + Year)

**Symptom:** Time fills; date stays `mm/dd/yyyy`; Submit fails validation or briefly hits `/formResponse` then shows required errors — Responses stay at 0.

**Cause:** Forms date is usually **three** fields (Month / Day / Year), not one textbox that accepts `01/15/2026`. `fill()` on the wrong control left the date empty while the run still looked “done.”

**Handled:**

- Detect date-shaped values → fill Month/Day/Year (or typed single date field)
- Verify digits stuck; fail the step if the date stays empty
- Submit `ok` only with confirmation copy; `/formResponse` + required errors → `validation`

## Date (en-US scaffold)

**Symptom:** ISO `YYYY-MM-DD` rejected or misparsed in a US-locale date field.

**Handled:** Normalize to `MM/DD/YYYY` parts for the Month/Day/Year path. Other locales — [unsolved](./unsolved.md).

## File attach vs assist

**Symptom:** File step fails under headless when Google only exposes the Drive picker.

**Handled:**

- Try settable `input[type=file]` / filechooser / picker Upload tab
- Confirm with a selected-file chip when possible
- Headed + TTY: pause for human; statuses `uploaded` | `assisted` | `skipped`
- Accept / size gates before attach; `verify --check` for live accept hints

Details: [file uploads](../file-uploads.md).

## Soft walls (CAPTCHA, login, validation)

**Symptom:** Unusual traffic, sign-in wall, or post-submit validation.

**Handled:** Classify soft vs hard; headed + TTY pauses for you; headless fails with a tip (`assist-headed-required`). **No CAPTCHA bypass.**

See [limitations](../limitations.md).

## Assist classification (fill vs file vs wall)

**Symptom:** Wrong tip (“fix your upload”) on a missing radio.

**Handled:** Assist need is classified by failure kind (`fill` / `file` / `pause` / `wall`) so tips match the step.

## Manual submit during assist

**Symptom:** Operator submits the form while paused for a field fix.

**Handled:** Detect submitted / dead page → fail `assist-advanced` (do only the asked assist, then Enter).

## Grid rows (`Parent — Row`)

**Symptom:** Multiple-choice grid needs one answer per row.

**Handled:** Init/fill titles like `Question — Row 1`; row narrow in the question block. Tick-box grids parse as `checkbox_grid` when the form marks multi-select cells.

## Files library paths

**Symptom:** Relative upload paths break across machines.

**Handled:** `files:<name>` resolves under `$GFORM_HOME/files/` (no traversal). CLI: `gform files`.

## Collect-email / invisible captcha flags

**Symptom:** Form needs a signed-in profile or shows an invisible captcha flag on inspect.

**Handled:** Inspect risk flags; `--strict` can hard-fail early; signed-in runs use `--auth`. Challenge at submit remains soft-wall assist — not auto-solved.
