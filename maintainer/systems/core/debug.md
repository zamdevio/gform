# Debug (`-d` / `--debug`)

Shipped (D0–D1). Opt-in depth for “what is the engine doing?” without flooding default TTY.

## Contract

| Topic | Rule |
|-------|------|
| Flag | Global `-d` / `--debug` → core `setDebugEnabled` (not CLI-only chrome) |
| Emit | `logger.debug` → `RunEmitter` (`level: detail`, `channel: verbose`) + `run.log` as `DBG` when a run sink is active |
| Default | No `-d` → today’s info / notice / warn only |
| Redaction | Never cookie jars / `storage.json` / auth tokens; truncate URLs / evidence; **never** dump step answer values |
| Correlation | `setDebugContext` prefixes `[run i/N] step k/M` on debug during batch / stepped runs |
| Separate `debug.log` | **Not used** — `DBG` lives in `run.log` when the run was started with `-d` |

## Surfaces

| Mode | Behavior |
|------|----------|
| Live panel | Latest breadcrumb under each worker on a nested **`└──`** line (dark blue); worker row keeps step detail |
| Print-and-go (`-nl`) | Normal `[debug]` / `DBG` lines with run+step attribution |
| `run view` / `run last` | Log tail includes `DBG` lines already written to that artifact’s `run.log` |

## Breadcrumb families

| Prefix | Meaning |
|--------|---------|
| `content · …` | resolve / cache / drive / accept / attach / decide |
| `verify · …` | form inspect + content checks |
| `step · enter/exit` | action + question (+ safe meta); exit ok/fail (+ submit outcome) |
| `browser · launch` | openId / headed / channel / preferDefault / auth on\|off |
| `wall · classify` | outcome + soft\|hard\|none (+ truncated evidence) |
| prefer-ask picks | Chosen menu option at debug when `-pa` + `-d` |

## Code map

| Piece | Path |
|-------|------|
| Gate + context | `packages/core/src/utils/logger.ts` |
| Content / verify | `packages/core/src/content/**`, `engine/library/library.ts` |
| Step enter/exit | `packages/core/src/engine/run/actions.ts` |
| Browser launch | `packages/core/src/engine/browser/browser.ts` |
| Wall classify | `packages/core/src/engine/submit/submit.ts` |
| Live `└──` panel | `packages/cli/src/shared/progress/line.ts` |
| Human debug format | `packages/cli/src/shared/logger/format.ts` |
| Global `-d` | `packages/cli/src/index.ts` · `shared/constants/argv.ts` |

## Related

[`logging.md`](logging.md) · [`../cli/emit.md`](../cli/emit.md) · [`../cli/prefer-ask.md`](../cli/prefer-ask.md) · walls [`walls.md`](walls.md)

## Out of scope / later

- Verbose debug as the default for all users
- Separate artifact `debug.log` / `--debug-file` (rejected — keep single `run.log`)
- Full OpenTelemetry / remote tracing
- Wave D JSON envelope polish ([`../../phases/terminal.md`](../../phases/terminal.md) §4) — parallel track
