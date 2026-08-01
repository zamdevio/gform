# Auth

Optional Google session support. Opt-in via CLI `--auth` only.

## Session path

Default: `$GFORM_HOME/auth/google.json`  
(usually `~/.local/share/gform/auth/google.json`)

```bash
gform auth login
gform run my-form --headless --auth
gform run my-form --headless --auth --auth-path /custom/google.json
```

## Notes

- No `--auth` → no session loaded even if the file exists
- File uploads / hard sign-in walls need auth; captcha is still out of scope
- `gform clean auth --yes` removes the saved session
