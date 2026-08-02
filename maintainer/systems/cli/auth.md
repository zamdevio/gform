# Auth profiles (CLI)

Multi-profile Google sessions under `$GFORM_HOME/auth/`.

## Layout

```text
$GFORM_HOME/auth/
  active.json              # { "profile": "work" }
  profiles/<name>/
    storage.json           # Playwright storageState
    meta.json              # name, times, lastVerifyStatus, email, …
```

## Commands

| Subcommand | Behavior |
|------------|----------|
| `auth` (no args) | Rich Commander help + banner |
| `auth create [name]` | One Playwright window; `--open <id>` / `browsers default`; `--default-browser` for OS reference |
| `auth activate [name]` | Set `active.json` (picker if omitted) |
| `auth list` | Listing rows (+ last verify status) |
| `auth verify [name]` | Session check; mutates meta (ok / invalid / inconclusive) |
| `auth show [name]` | Meta + path |
| `auth delete [name] --yes` | Remove profile; clear active if it was active |

## Run resolution (`--auth` / `--profile`)

1. `--profile <name>`  
2. active profile  
3. TTY → picker  
4. non-TTY → first profile  

## Google sign-in block

Bundled Chromium (“Chrome for Testing”) is often rejected. Create uses `channel=chrome|msedge` when installed. OS default browser open is a **reference only** (cookies do not transfer).

**Session gate:** create/verify require myaccount URL + Google auth cookies (rejects `account/about` and login pages). Email is stored in `meta.json`; duplicate emails across profiles are blocked on create and warned on verify.

**Verify outcomes:** `signed_in` → meta `ok`; `signed_out` → meta `invalid`; network/timeout/launch → `inconclusive` (never marked invalid). See [`doctor.md`](doctor.md) for host-wide `--auth`.

## Core

- `engine/browser/profiles.ts` — store / resolve  
- `engine/browser/session.ts` — `inspectGoogleSession` + nav failure classify  
- `engine/browser/launch.ts` — channel + system open  
- `createAuthProfile` / `verifyAuthProfile` / `launchSession({ auth, authProfile })`
