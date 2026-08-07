# Phase: Debug logs (richer, honest, opt-in depth)

> **Status:** **D0b ready** (+ `-D` delay visible in live/print-and-go). Next: **D1** coverage. Prefer-ask map: [`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md).

**Goal:** Make “what is the engine doing?” obvious when the operator asks for it — especially run, verify (remote fetch + form inspect for file accept), and other long ops. Improve debug-level logs and breadcrumbs without flooding the default TTY.

**Why not inside P3:** P3 already requires **notices** for content resolve / cache / mime / form inspect. This phase is the broader debug story: levels, redaction, correlation ids, optional file sinks, and making `-d` / debug actually useful across commands.

**Not this phase:** prefer-ask menus; new step actions; CAPTCHA bypass; replacing Wave D JSON envelopes ([`terminal.md`](terminal.md) §4).

---

## Product north star

```bash
gform run survey -d
# [debug] content · resolve url=… cache=miss
# [debug] content · fetch bytes=12400 sha256=…
# [debug] accept · live=[pdf,image] yaml=[pdf] → effective=[pdf]
# [debug] fill · file question="Resume" input=found setInputFiles=ok

gform verify survey -d
# [debug] verify · inspect form for file accept…
# [debug] verify · content step[2] mime=application/pdf ok
```

Default (no `-d`) stays today’s info/notice/warn. Silent/json remain host policy.

---

## Decisions (draft — lock in implementation wave)

| Topic | Lean |
|-------|------|
| Flag | Keep global `-d` / `--debug`; ensure it reaches core emit (not CLI-only) |
| Levels | Map debug → `RunEmitter` / logger debug sink; no `console.*` in core |
| Redaction | Never log cookie jars / storage.json / full auth tokens; truncate huge payloads |
| Correlation | `runId` / `batchId` / `runIndex` on debug lines when in a run |
| File sink | Optional later (`--debug-file` or artifact `debug.log`) — not required for v1 |
| Prefer-ask | When both on: log chosen menu option at debug |
| Default noise | Move run **auto-decide** / internal chatter (`content · decide · …`, similar) off the default notice stream onto **debug** once `-d` is honest — keep operator-facing tips on info/warn |
| Live panel (`-r N`, workers) | Under each worker row, latest `-d` breadcrumb on a nested **`└──`** line (pnpm-style tree, dark blue); worker row keeps step detail. No scrolling debug spam. |
| Print-and-go (`-nl`) | Same debug events print as normal debug lines, prefixed with **run + step** identity (`[run i/N] step k/M …`) so multi-run logs stay attributable |

---

## Waves (sketch)

### D0 — Emit path honesty

1. Audit which “debug” flags only paint CLI chrome vs reach core.
2. Ensure content/verify/run fill already-P3 notices have matching **debug** detail (URLs truncated, hashes, accept sets).
3. Docs: when to use `-d` vs default notices.

**D0 landing:** `-d` reaches core via `setDebugEnabled` + gated `logger.debug` → RunEmitter. Matching debug lines for content resolve/fetch/accept, verify, fill `setInputFiles`, and prefer-ask picks. Docs/agents/artifacts + CLI `--debug` copy updated. Default notices unchanged (relocate in D0b).

### D0b — Quiet default / multi-run debug surface *(with prefer-ask)*

4. Relocate auto-decide / internal run breadcrumbs to debug (default TTY quieter; `-d` shows them).
5. Live panel: dark-blue debug mark on worker-slot debug lines for concurrent `-r` / `-C` runs.
6. Print-and-go: include run index + step index on each debug line.

**D0b landing:** `content · decide` / resolve / cache / drive / inspect accept chatter is `logger.debug` (warns stay). `setDebugContext` prefixes `[run i/N] step k/M` on debug. Live panel hushes notice/verbose scroll and nests a dark-blue **`└──`** debug line under each worker; print-and-go styles the same attribution. Sequential `-D` freezes the summary timer (blue) + `delaying …`.

### D1 — Run / verify / inspect coverage

7. Fill step entry/exit debug (action, question, outcome) without dumping answers in CI logs by default (or gate secrets).
8. Browser launch / profile selection debug (open-id, headed, channel) — no storage bodies.
9. Gate / wall classification debug (soft vs hard reason codes).

### D2 — Optional sinks

10. Artifact `debug.log` or `--debug-file` if operators still can’t diagnose from TTY.
11. Align with Wave D JSON smokes if useful (`run.message` debug in envelopes).

**Done when:** `-d` on run/verify shows actionable behind-the-scenes detail; default TTY not noisier; multi-run debug attributable (live mark or run/step prefix); secrets redacted; gate clean.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Wave checklist |
| [`policy.md`](policy.md) P3 | Prerequisite notices for content/verify |
| [`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md) | Decision forks to log when both enabled |
| [`systems/core/logging.md`](../systems/core/logging.md) | Emit / logger bridge |
| [`systems/cli/emit.md`](../systems/cli/emit.md) | CLI sink mapping |
| [`terminal.md`](terminal.md) §4 | JSON envelope parallel track |
| [`active-phase.md`](active-phase.md) | Sequencing |

---

## Out of scope / later

- Shipping verbose debug as the default for all users
- Full OpenTelemetry / remote tracing
- Prefer-ask UI (separate phase)
