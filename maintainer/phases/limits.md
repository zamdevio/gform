# Phase: limits (soft walls + hard walls)

## Goal

Make gform feel like a **starter co-pilot**, not a brick wall: when Google (or the form) asks a human for something automation cannot honestly do, **pause and hand the wheel over** — then resume. When nothing can help, **stop with a reason** and keep normal run artifacts.

## Taxonomy

| Kind | Examples | Behavior |
|------|----------|----------|
| Soft | captcha, login, validation, file picker | `--assist` (default on TTY) + headed → `waitForHuman` → re-probe |
| Hard | closed, already-responded, timeout, dead browser | Fail; log reason; write manifest/history as today |

**Never:** CAPTCHA bypass, credential stuffing, SSO/2FA automation beyond saved session cookies.

## Shipped in this phase

- `packages/core/src/engine/walls.ts` — soft/hard classification
- `packages/core/src/engine/human.ts` — Enter-to-continue assist
- Submit + page-gate assist loops; inspect softens file-upload / login to warn (strict still hard-fails)
- `pause` step uses human assist (+ optional `message`) instead of Playwright inspector
- CLI `--no-assist`; docs `limitations.md` rewritten around assist vs hard walls

## Non-goals

- Auto-solving captchas
- Uploading files via OS chooser automation
- Silent retries that hide hard walls

## Done when

- Soft wall on headed TTY: operator can finish and press Enter → run continues / submit ok
- Hard wall: clear error, `status=failed` (or equivalent) on manifest, history row present
- `--no-assist` / non-TTY: soft walls fail immediately with tip
