# Edge cases — unsolved

Known gaps, by-design refusals, and areas that still flake. Prefer this list before assuming a new bug.

Related: [solved](./solved.md) · [limitations](../limitations.md) · [roadmap](../roadmap.md)

## By design (will not automate)

| Gap | Why |
|---|---|
| CAPTCHA / bot-check **bypass** | Abuse vector — headed assist only |
| Headless Google password login in YAML | Unsafe / brittle — use `gform auth create` + `--auth` |
| Full My Drive picker as a robot | Attach when a settable input / Upload tab works; else assist |
| Survey abuse / unauthorized bulk spam | Not the product |

## Still fragile

### File uploads under concurrency

Authenticated uploads with `concurrency > 1` race on picker / input attachment. Prefer concurrency 1 for file-heavy forms. See [file uploads](../file-uploads.md) and [roadmap](../roadmap.md).

### Chip race after setInputFiles

Sometimes the file is set but the “Selected files” chip never appears in time → assist or `skipped`. Re-run or headed assist.

### Branching (go-to-section)

Inspect records branch metadata. Fill does **not** auto-follow branches — your YAML `next` order must match the path the form takes for those answers.

### Required-error locale coverage

Failed-Next detection matches English plus a few common locales, and falls back to `aria-invalid`. Unusual UI languages may still burn seek advances with a vague “Question not found.” Prefer English UI for unattended runs, or headed assist.

### Date / time / duration beyond the happy path

| Gap | Notes |
|---|---|
| Non–en-US date widgets | Only ISO → `MM/DD/YYYY` is special-cased |
| Dedicated YAML `date` / `time` / `duration` actions | Still `action: text` + heuristics |
| Duration UI (H:M:S) | Parse may flag subtype; fill is not duration-aware |
| AM/PM or split year-month-day only | Not fully covered |

### Dropdown DOM drift

Depends on Forms listbox/`data-value` chrome. Localized labels or options that only match by fuzzy text can still miss. Prefer exact inspected labels.

### Grid heuristics

Odd row labels, nested layout, or aria text that does not contain the column label can pick the wrong cell. Tick-box grid fill is usable but less battle-tested than MC grids.

### Question title collisions

Exact heading match is preferred; partial / label fallbacks can confuse form title vs question title on odd markup. Keep question titles unique and match inspect output.

### Invisible captcha

Inspect can flag `data-should-execute-invisible-captcha-on-form-submit`. There is no pre-solve. At submit / probe you still get soft-wall assist (or headless fail).

### Inspect vs live gates

Public HTML inspect and a live headed page can disagree (login, bot interstitial). Live `run` probes are authoritative for that session.

### Shuffle / index fill

Options are matched by **label**, not position. Shuffled options are fine if labels match; there is no “pick index 2” API (intentional).

### Short-text validation hints

Email / number / regex constraints from Forms are not fully surfaced into fill. Wrong format → validation wall (assist or fail).

### Image / video-only chrome

Non-answer chrome (image / video blocks) as first-class typed items is incomplete — usually ignore when scaffolding steps.

## When something new shows up

1. Keep the artifact (`gform run view <id>`), especially the FAILED screenshot.
2. Note headed vs headless, auth profile, concurrency, and whether re-run succeeds without YAML changes (flake vs contract bug).
3. Check [solved](./solved.md) — if the tip already describes it, re-run or use `-H`.
4. If it is a new DOM pattern, it belongs here (unsolved → solved once hardened).
