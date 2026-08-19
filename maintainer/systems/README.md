# Systems maps

How subsystems wire **today**. Sequencing lives in `maintainer/phases/`.

| Map | Topic |
|-----|--------|
| [`core/README.md`](core/README.md) | Engine sheets (config, runner, walls, runtime target, …) |
| [`cli/README.md`](cli/README.md) · [`cli/aliases.md`](cli/aliases.md) · [`cli/emit.md`](cli/emit.md) · [`cli/listing.md`](cli/listing.md) · [`cli/auth.md`](cli/auth.md) · [`cli/browsers.md`](cli/browsers.md) · [`cli/doctor.md`](cli/doctor.md) | Commander host — aliases, logger, emit, listings, auth, browsers, doctor |
| [`health.md`](health.md) | typecheck / test / knip / madge |

## Package split (one-liner)

```text
packages/core   @zamdevio/gform-core   — domain engine (no commander)
packages/cli    gform-cli (private)    — thin host
root            gform                  — publishes bin + exports gform/core
forms/ profiles/                       — repo examples only (not core source)
```

**Rule:** core must not import `commander`. Build: `pnpm core:build` then `pnpm cli:build`.

**npm lock:** canonical SDK is `@zamdevio/gform-core` (own package). Root `gform/core` export is an alias. Do not collapse to subpath-only. Unscoped CLI `gform` stays — we own that name. Details: [`npm.md`](npm.md).

Agents: [`../agents/README.md`](../agents/README.md).  
Deep core maps: [`core/`](core/). Do **not** keep a separate `core-cli.md` — that overview lives here + `core/` + [`cli/`](cli/).
