# Auth

Optional Google session support. Opt-in via CLI `--auth` or `--profile`.

## Profiles

```text
$GFORM_HOME/auth/
  active.json
  profiles/<name>/storage.json
  profiles/<name>/meta.json
```

```bash
gform auth create work          # sign in (prefers system Chrome)
gform auth activate work        # set active (first profile auto-activates)
gform auth list
gform auth verify
gform run my-form --headless --auth
gform run my-form --headless --profile work
```

### Resolving a profile on `run --auth`

1. `--profile <name>` if set  
2. else active profile (`active.json`)  
3. else TTY → interactive picker  
4. else non-TTY → first profile  

## Google “This browser or app may not be secure”

Playwright’s bundled Chromium is branded **Chrome for Testing**. Google often rejects sign-in there.

`gform auth create` opens **one** Playwright-controlled window:

1. `--open <id>` if set  
2. else `gform browsers default`  
3. else auto: Chrome → Brave → Edge → Chromium → Playwright  

Optional `--default-browser` also opens the login URL in the **OS** default browser as a reference — **cookies do not transfer**; always finish sign-in in the gform window.

See [browsers.md](./browsers.md).

## Create / verify

- `auth create` only saves after a **real** Google sign-in (myaccount + auth cookies). Pressing Enter on the login page is rejected.  
- Account email is stored when readable; creating the same Google account under a second profile name is blocked.  
- `auth verify` classifies the session:
  - **ok** — signed in; refreshes `lastVerifiedAt` / email in `meta.json`
  - **invalid** — confirmed signed out (login / about / no cookies); meta → `lastVerifyStatus: invalid`
  - **inconclusive** — network, timeout, or launch failure; recorded but **not** treated as logout

Quick host snapshot (saved meta only): `gform doctor`. Live verify all profiles: `gform doctor --auth` (see [doctor.md](./doctor.md)).

## Notes

- No `--auth` / `--profile` → no session loaded even if profiles exist  
- `gform clean auth` removes all profiles (y/N on TTY; `--yes` for non-TTY / CI)  
- `gform auth delete [name]` same confirm policy  
- `gform auth` (no subcommand) shows rich help  
