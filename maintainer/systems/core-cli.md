# Core / CLI split

```text
packages/core   @gform/core   — config, runner, inspect, init, artifacts, policies
packages/cli    gform-cli     — commander commands + edit --ask (inquirer)
root            gform         — publishes bin → dist/cli.js (tsup)
```

**Rule:** core must not import `commander`. Playwright stays in core (automation engine).

**Build:** `pnpm core:build` (tsc) then `pnpm cli:build` (tsup).

**Dev:** `pnpm cli:dev` / `pnpm gform -- …`
