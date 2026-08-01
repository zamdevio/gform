# Core / CLI split

```text
packages/core   @zamdevio/gform-core   — config, runner, inspect, init, artifacts, policies
packages/cli    gform-cli     — commander commands + edit --ask (inquirer)
root            gform         — publishes bin → dist/cli.js (tsup) + exports gform/core
forms/          repo examples / _template (not core source)
profiles/       repo examples (not core source)
```

**Naming:** unscoped `gform` for the CLI; `@zamdevio/gform-core` for the engine (npm org `@gform` is taken). Do not put sample YAML under `packages/core` or `packages/cli`.

**Rule:** core must not import `commander`. Playwright stays in core (automation engine).

**Build:** `pnpm core:build` (tsc) then `pnpm cli:build` (tsup).

**Dev:** `pnpm cli:dev` / `pnpm gform -- …`
