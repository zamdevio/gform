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

`gform auth create` opens **one** Playwright-controlled window (Chrome → Brave → Edge → Chromium, host-aware). Optional `--system-browser` also opens the OS default browser as a reference — **cookies do not transfer**; always finish sign-in in the gform window.

## Notes

- No `--auth` / `--profile` → no session loaded even if profiles exist  
- `gform clean auth --yes` removes all profiles  
- `gform auth` (no subcommand) shows rich help  
