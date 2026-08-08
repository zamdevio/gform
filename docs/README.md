# Documentation

Canonical user docs for **gform** (synced into `apps/docs` → [thegform.pages.dev](https://thegform.pages.dev)).

## Start here

| Page | Topic |
|------|--------|
| [install.md](./install.md) | npm / repo install, Playwright, `GFORM_HOME`, WSL |
| [guide.md](./guide.md) | First form lifecycle + recovery |
| [concepts.md](./concepts.md) | Mental model: contracts, pools, policies, artifacts |

## Reference

| Page | Topic |
|------|--------|
| [commands/](./commands/README.md) | CLI command reference |
| [schema.md](./schema.md) | Form YAML contract |
| [inspect-verify.md](./inspect-verify.md) | Live inspect + verify / `--check` |
| [file-uploads.md](./file-uploads.md) | `local` / `gdrive` / `remote` |
| [repeat.md](./repeat.md) | Repeat, pools, variants, dedupe |
| [policies.md](./policies.md) | Named run presets |
| [auth.md](./auth.md) | Google session profiles |
| [artifacts.md](./artifacts.md) | Runs, traces, history, restore |
| [portable.md](./portable.md) | XDG paths + library lookup |
| [platform.md](./platform.md) | Cross-OS parity: data home, WSL, browsers, output |
| [browsers.md](./browsers.md) | Discovery / setup / default |
| [doctor.md](./doctor.md) | Host health |
| [limitations.md](./limitations.md) | Soft vs hard walls, honesty |
| [edge-cases/](./edge-cases/) | Solved vs unsolved fill/run edge cases |
| [roadmap.md](./roadmap.md) | Reliability phases (planned) |
| [architecture.md](./architecture.md) | Core / CLI / SDK |
| [agents.md](./agents.md) | Coding-agent playbook |

Local site: `pnpm docs:dev` → http://localhost:8285  
Prod: https://thegform.pages.dev
