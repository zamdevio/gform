# Soft / hard walls

**Paths today:** `packages/core/src/engine/submit/{walls,human}.ts` (+ hooks in runner/submit/inspect)

User-facing: [`docs/limitations.md`](../../../docs/limitations.md).

| Kind | Examples | Behavior |
|------|----------|----------|
| Soft | captcha / Google /sorry unusual-traffic, login, validation, file pause | Assist on TTY + headed → wait for human → re-probe |
| Hard | closed, already-responded, timeout, dead browser, **network down** | Stop, reason, keep manifest/history |

**Never:** CAPTCHA bypass, credential stuffing, SSO/2FA automation beyond saved session cookies.

Bot-check interstitial (`google.com/sorry`, “unusual traffic”) is detected in `probePageGates` before steps run — headed + assist pauses so you can solve it; headless fails with a clear tip (`--headed --assist`, `-ko`).

Also shipped: `pause` step uses human assist (+ optional `message`); CLI `--no-assist` / `-na`; inspect softens file-upload / login to warn (`--strict` still hard-fails).

## Impurity today

`human.ts` uses `process.stdin` / `process.stdout.isTTY` directly.

## Target

`canAssistHuman` / `waitForHuman` become host hooks or `adapters.system` — core only calls `host.waitForHuman?.(message)` when assist is enabled.
