# CLI listing / primary payload

**Owner:** CLI host (`packages/cli/src/shared/listing/`). Core stays data-only.

## Split

| Channel | Style | Gate |
|---------|--------|------|
| Status logs | `[gform] [level] …` (i18nprune brackets) | quiet / silent / json |
| Primary lists | expgov meta + `·` bullets + footer | **on** under quiet; off under silent / json |

## Policy

`applyListPolicy(items, { top, full })` — globals `-T/--top` (default **10**) and `-F/--full`.

Extend by importing `listing.*` + `applyListPolicy` from any command. JSON paths skip human listing and dump the full array (Wave D can add truncation guidance on envelopes later).

## Wired today

- `gform list`
- `gform run list`
- `gform policies`

## Related

- [`emit.md`](emit.md) — status emit pipe
- [`phases/aliases.md`](../../phases/aliases.md) — shipped (`ls`/`rm`/`ver`/`br`, `-jp`, …)
