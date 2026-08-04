# Limitations

What gform will **not** fake, plus how soft walls get a human assist instead of dying silently.

## Soft walls (human assist)

Assist needs a **headed** browser **and** a TTY. Headless never pauses for Enter.

On a headed TTY, soft walls pause: solve the hard bit in the window, press Enter, continue. Disable with `--no-assist`.

| Wall | Assist |
|---|---|
| CAPTCHA / unusual traffic | Solve in browser — **no bypass** |
| Login / permission | Sign in in browser, or use `gform auth create` + `--auth` |
| Field validation errors after submit | Fix answers in browser |
| File uploads | Prefer `action: file` with `source.type` `local` \| `gdrive` \| `remote` (+ `accept` / `maxBytes`). gdrive: `id:` and/or `link:`. Auto-set when a plain file input exists; Drive UI → headed assist. Detect via Forms **Selected files** listitem. Best-effort Drive download into `content/` using the auth session. Status: uploaded / assisted / skipped. Map: [file-uploads](./file-uploads.md). |
| Auto-fill miss (odd widget / DOM drift) | Headed + assist: pause, fix in browser, Enter — continue the run |
| Pause / assist-only file under headless | Fail with `assist-headed-required` + tip for `--headed` / `-ko` |
| Manual submit while paused | Fail with `assist-advanced` — do only the asked assist, then Enter |

Unattended / headless: soft walls fail with a clear tip (`--headed`, `--auth`, or `--no-assist` for CI). Failed assists are not success — `--once` / `-sd` / unique stay clean.

## Hard walls (stop + reason + keep run state)

No amount of clicking helps. We **stop**, log why, and write the run manifest / history as usual.

| Wall | Why |
|---|---|
| Form closed / not accepting | Owner closed it |
| Already responded | Limit-to-1 for this Google account |
| Timeout / browser closed mid-run | No recoverable page state |
| Strict mode + invisible captcha flag | You asked to abort early (`--strict`) |
| Strict mode + collect-email without `--auth` | Email collection needs a signed-in profile |

## Still out of scope (by design)

| Thing | Why |
|---|---|
| CAPTCHA / bot-challenge **bypass** | Abuse vector; assist only |
| Headless email+password Google login in YAML | Unsafe and brittle — use `gform auth create` |
| Bulk spam / fabricated research spam | Abusive |
| Guaranteed survival after the owner redesigns questions | Update your YAML |

## What works well

- Public forms (no login)
- Signed-in forms after `gform auth create` + `--auth` (incl. collect-email)
- Soft walls with `--policy demo|watch` (headed) + assist on TTY
- Multi-page radio / checkbox / text / dropdown / linear / rating + Next/Submit
- Grid rows scaffolded as `Parent — Row` radios
- Fully unattended runs when YAML is complete and `--no-assist` (or non-TTY)
