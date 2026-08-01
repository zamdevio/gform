# gform

Portable TypeScript CLI for Google Forms automation (YAML configs + Playwright).

## Layout

```text
packages/core   @zamdevio/gform-core — engine (config, runner, inspect, artifacts)
packages/cli    commander host + interactive edit --ask
apps/docs       VitePress → thegform.pages.dev
docs/           user docs (synced into apps/docs)
maintainer/     contributor maps (not published)
forms/          repo examples / starter (_template.yaml) — not part of core
profiles/       repo examples (unused at runtime — decide placement)
```

Published CLI: unscoped `gform`. Engine: `@zamdevio/gform-core` (also `gform/core`). Repo: [zamdevio/gform](https://github.com/zamdevio/gform). Docs: [thegform.pages.dev](https://thegform.pages.dev).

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
| [docs/ARTIFACTS.md](docs/ARTIFACTS.md) | Artifacts, submit/answers facts, run list |
| [docs/GUIDE.md](docs/GUIDE.md) | Day-to-day usage + edit --ask REPL |
| [docs/POLICIES.md](docs/POLICIES.md) | Named run presets |
| [docs/REPEAT.md](docs/REPEAT.md) | Repeat, pools, dedupe |
| [docs/AUTH.md](docs/AUTH.md) | Optional Google session |
| [docs/LIMITATIONS.md](docs/LIMITATIONS.md) | Soft walls (assist) vs hard walls |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Dev layout + PR notes |
| [maintainer/README.md](maintainer/README.md) | Core/CLI systems map |

Local docs site: `pnpm docs:dev` (port 8285).

## Quick start

```bash
gform init 'https://docs.google.com/forms/d/e/…/viewform' --name contact
gform edit contact --ask
gform list
gform verify contact
gform run contact --policy demo
gform run list
gform run last
```

## Important flags

- `--trace` — screenshot **every** step (default: fail-only)
- `--pw-trace` — save Playwright `pw-trace.zip` in the run dir
- `--debug` — god-tier developer diagnostics
- `--policy safe|demo|load|watch` — presets (CLI flags override)
- `--forms-dir <dir>` — override form name lookup root
- `--no-assist` — never pause for captcha/login/validation (default: assist on TTY + headed)
- `--no-color` — plain output

Use only on forms you own or are authorized to submit to.