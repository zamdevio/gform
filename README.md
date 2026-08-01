# gform

Portable TypeScript CLI for Google Forms automation (YAML configs + Playwright).

## Install

```bash
pnpm install
pnpm exec playwright install chromium
pnpm build
pnpm i -g .
```

Data lives in `~/.local/share/gform/` (override with `GFORM_HOME`).

## Docs

| Doc | Topic |
|---|---|
| [docs/PORTABLE.md](docs/PORTABLE.md) | XDG paths, form lookup, add/verify/delete/clean |
| [docs/ARTIFACTS.md](docs/ARTIFACTS.md) | Artifacts layout, `--trace` / `--pw-trace` / `--debug`, run list |
| [docs/GUIDE.md](docs/GUIDE.md) | Day-to-day usage |
| [docs/POLICIES.md](docs/POLICIES.md) | Named run presets |
| [docs/REPEAT.md](docs/REPEAT.md) | Repeat, pools, dedupe |
| [docs/AUTH.md](docs/AUTH.md) | Optional Google session |
| [docs/LIMITATIONS.md](docs/LIMITATIONS.md) | Hard can'ts |

## Quick start

```bash
# scaffold YAML from a live form URL (writes to $GFORM_HOME/forms)
gform init 'https://docs.google.com/forms/d/e/…/viewform' --name contact
gform edit contact --ask

gform list
gform verify contact
gform run contact --policy demo

# history (includes submit=ok|captcha|…; times are local)
gform run list
gform run last
gform run show <id>
```

## Important flags

- `--trace` — screenshot **every** step (default: fail-only)
- `--pw-trace` — save Playwright `pw-trace.zip` in the run dir
- `--debug` — god-tier developer diagnostics
- `--policy safe|demo|load|watch` — presets (CLI flags override)
- `--forms-dir <dir>` — override form name lookup root

Use only on forms you own or are authorized to submit to.
