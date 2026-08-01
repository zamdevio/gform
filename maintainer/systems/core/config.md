# Config

**Paths today:** `packages/core/src/config/{schema,load,types}.ts`

## Schema

Zod `formConfigSchema` — `name`, `url`, `options`, `steps[]` (radio/checkbox/text/select/next/back/submit/pause/wait). `pause` may carry `message` for human assist.

## Load / lookup

`resolveFormPath` / `listResolvableForms` search (existing dirs only):

1. explicit path
2. `--forms-dir` / `GFORM_FORMS_DIR`
3. `./forms` (cwd)
4. `$GFORM_HOME/forms`

**Impurity today:** `node:fs`, `process.cwd()`, `process.env`.

## Target

- Types → `types/config/`
- Constants (default labels, etc.) → `shared/constants/config.ts`
- IO via `ctx.adapters.fs` + `ctx.paths` / `ctx.env`
