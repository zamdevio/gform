# CLI host (`packages/cli`)

Thin Commander host — argv, banners, help, `--ask` UI, **logger + emit pipe**. Domain logic stays in `@zamdevio/gform-core`.

| Doc | Covers |
|-----|--------|
| [`emit.md`](emit.md) | `RunEmitter` → CLI logger |
| [`listing.md`](listing.md) | Primary list payload + `-T`/`-F` policy |
| [`../cli.md`](../cli.md) | Stub — command map + color tokens |

## Stack

| Piece | Path |
|-------|------|
| Args | `commander` |
| Logger | `shared/logger/` (`[gform] [info] …` + policy) |
| Emit sink | `shared/run/render-run-event.ts` → `createCliRunEmitter` |
| Run flags | `shared/run-options.ts` |
| Style / help / banner | `shared/{style,help,banner,ansi}.ts` |
