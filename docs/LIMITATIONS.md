# Limitations

What gform will **not** fake, plus how soft walls get a human assist instead of dying silently.

See also: [maintainer phase `limits.md`](../maintainer/phases/limits.md).

## Soft walls (human assist)

On a TTY with a **headed** browser, soft walls pause: solve the hard bit in the window, press Enter, continue. Disable with `--no-assist`.

| Wall | Assist |
|---|---|
| CAPTCHA / unusual traffic | Solve in browser — **no bypass** |
| Login / permission | Sign in in browser, or use `gform auth login` + `--auth` |
| Field validation errors after submit | Fix answers in browser |
| File uploads | Put a `pause` step (optional `message:`) before/after the upload question |

Unattended / headless: soft walls fail with a clear tip (`--headed`, `--auth`, or `--no-assist` for CI).

## Hard walls (stop + reason + keep run state)

No amount of clicking helps. We **stop**, log why, and write the run manifest / history as usual.

| Wall | Why |
|---|---|
| Form closed / not accepting | Owner closed it |
| Already responded | Limit-to-1 for this Google account |
| Timeout / browser closed mid-run | No recoverable page state |
| Strict mode + invisible captcha flag | You asked to abort early (`--strict`) |

## Still out of scope (by design)

| Thing | Why |
|---|---|
| CAPTCHA / bot-challenge **bypass** | Abuse vector; assist only |
| Headless email+password Google login in YAML | Unsafe and brittle — use `gform auth login` |
| Bulk spam / fabricated research spam | Abusive |
| Guaranteed survival after the owner redesigns questions | Update your YAML |

## What works well

- Public forms (no login)
- Signed-in forms after `gform auth login` + `--auth`
- Soft walls with `--policy demo|watch` (headed) + assist on TTY
- Multi-page radio / checkbox / text / dropdown + Next/Submit
- Fully unattended runs when YAML is complete and `--no-assist` (or non-TTY)
