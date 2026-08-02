# Doctor

Host health check for gform — layout, browsers, library, and auth profile metadata.

```bash
gform doctor                 # fast: disk + inventory
gform doctor --browser       # also headless-probe default browser
gform doctor --browser chrome
gform doctor --auth          # also live-verify each profile (updates meta)
gform doctor --auth --browser --headless
gform doctor --json
```

## Default

Reads disk / local inventory only:

- Node + Playwright versions, `$GFORM_HOME` writable
- Layout dirs (forms / artifacts / auth / browsers / history)
- Library form count + last history row
- Browser inventory (ready / found / missing, ★ default)
- Auth profiles with **last saved** verify status (`ok` / `invalid` / `inconclusive` / never)

Does **not** open a browser or hit Google.

## `--browser [id]`

Headless launch+close probe (same idea as `gform browsers check`):

- no id → `browsers default`, else first **ready** target
- fail → error issue (auth create / run will likely fail too)

## `--auth` (live verify)

Runs `auth verify` for every profile:

| Outcome | Exit / meta | Meaning |
|---------|-------------|---------|
| ok | meta → `ok` | Signed in; refreshes email / `lastVerifiedAt` |
| invalid | meta → `invalid` | Confirmed signed out / bad session |
| inconclusive | meta → `inconclusive` | Network / timeout / launch failure — **not** treated as logout |

## Related

- [auth.md](./auth.md) — profiles + verify semantics  
- [browsers.md](./browsers.md) — setup / default launch browser  
