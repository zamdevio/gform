# Fill / submit edge harden (shipped)

> **Receipt:** Headless choice stickiness, failed-Next detection, submit confirmation honesty, dropdown absolute keyboard, chrome-only control detection. User catalog: [`docs/edge-cases/`](../../../docs/edge-cases/).

**Not this receipt:** CAPTCHA bypass; full Drive picker robot; branch-aware auto-next; dedicated `date`/`time`/`duration` YAML actions.

---

## Landed

| Area | Behavior | Code |
|------|----------|------|
| Checkbox / radio stick | Retry click/Space until `aria-checked` | `ensureChoiceOn` (`engine/run/actions.ts`) |
| Explicit Next | Must change page marker or surface required errors | `clickNextExpectAdvance` |
| Auto-next seek | Stop on validation / same-page Next; paint settle first | `seekQuestionViaNext`, `waitForQuestionPaint` |
| Chrome-only Next | Detect date/time/file/spinbutton/Add-file as answer controls | `pageHasAnswerControls` |
| Dropdown | Home/top keyboard → absolute index; force-click retry; relative last | `selectDropdown` |
| Date widgets | Month/Day/Year (or typed single field); fail if empty | `fillFormsDate`, `parseDateParts` |
| Submit classify | `ok` needs confirmation copy; `/formResponse`+required errors → validation | `probeSubmitPage` (`engine/submit/submit.ts`) |
| `gform files` parent | Bare `gform files` → help, exit 0 (like auth/br/clean) | `commands/files` + `HELP_ONLY_PARENTS` |
| Docs | `docs/edge-cases/{index,solved,unsolved}.md` + Debug sidebar | `apps/docs/.vitepress/sidebar.ts` |

---

## Operator notes

- **Submit ok + empty Responses:** usually wrong editor form (duplicate title) or stale Responses tab. Match YAML published URL / `inspect` entry id to Share → responder link. Artifact `submit.evidence` should now say `url+confirmation`.
- **Dropdown `selected=Option 2` while wanting Option 1:** was relative ArrowDown from a stale selection — fixed.

---

## Follow-ons (still open)

See [`docs/edge-cases/unsolved.md`](../../../docs/edge-cases/unsolved.md) and [`../phases/parse.md`](../phases/parse.md) (duration / img-video).
