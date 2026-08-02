# Doctor (CLI)

`gform doctor` — host health snapshot.

## Behavior

| Mode | Core | Notes |
|------|------|-------|
| default | `collectDoctorReport()` | Disk + discovery; **no** live Google / launch |
| `--browser [id]` | `probeBrowser` | Default id, or first ready; opt-in launch smoke |
| `--auth` | `verifyAuthProfile` per profile → refresh report | Mutates `meta.json`; network/timeout → inconclusive |

## Report extras (always)

- `node` / `playwright` versions  
- `homeWritable` write probe  
- `library.forms` count  
- `lastRun` from `history.jsonl` (newest row)

## UX

- Listing: meta → Layout → Library → Last run → Browsers → (probe) → Auth → Issues  
- Tips when `--browser` / `--auth` not used  
- Footer ok/fail; exit `1` on any **error**-level issue  
- `--json` / global `-j` dumps `DoctorReport`

## Files

| Layer | Path |
|-------|------|
| Types | `packages/core/src/types/doctor/` |
| Collect | `packages/core/src/system/doctor.ts` |
| CLI | `packages/cli/src/commands/doctor/` |

## Verify semantics (shared with `auth verify`)

`inspectGoogleSession` → `signed_in` | `signed_out` | `inconclusive`.  
Ingestion: ok / invalid mutate accordingly; inconclusive records attempt only.
