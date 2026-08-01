# Soft / hard walls

**Paths today:** `packages/core/src/engine/{walls,human}.ts` (+ hooks in runner/submit/inspect)

User-facing: [`docs/limitations.md`](../../../docs/limitations.md). Phase: [`phases/limits.md`](../../phases/limits.md).

| Kind | Examples | Behavior |
|------|----------|----------|
| Soft | captcha, login, validation, file pause | Assist on TTY + headed → wait for human → re-probe |
| Hard | closed, already, timeout, dead browser | Stop, reason, keep manifest/history |

## Impurity today

`human.ts` uses `process.stdin` / `process.stdout.isTTY` directly.

## Target

`canAssistHuman` / `waitForHuman` become host hooks or `adapters.system` — core only calls `host.waitForHuman?.(message)` when assist is enabled.
