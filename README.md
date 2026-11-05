<div align="center">
  <img src="https://thegform.pages.dev/gform.svg" width="72" height="72" alt="gform logo" />

  <h1>gform</h1>

  [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
  [![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![pnpm](https://img.shields.io/badge/pnpm-package%20manager-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)

  <p><strong>Google Forms, treated like code.</strong></p>
  <p>
    Portable, observable Google Forms automation from the terminal — YAML contracts, live inspection, auth profiles, file uploads, batch execution, and run artifacts.
  </p>
  <p>
    <a href="https://thegform.pages.dev">Docs</a> ·
    <a href="https://github.com/zamdevio/gform">GitHub</a> ·
    <a href="#real-workflow">Quick start</a>
  </p>
</div>

---

Inspect a live form, capture it as YAML, verify its contract, run it with reusable auth, and audit every result. GForm is a TypeScript CLI and reusable engine — not a one-off fill script tied to a single form or browser setup.

| Surface | URL | Role |
|---------|-----|------|
| **Documentation** | [thegform.pages.dev](https://thegform.pages.dev) | Install, commands, schema, artifacts, limitations |
| **GitHub** | [github.com/zamdevio/gform](https://github.com/zamdevio/gform) | Source, issues, contributions |
| **CLI** | [`@zamdevio/gform`](https://www.npmjs.com/package/@zamdevio/gform) | Published npm package |
| **Engine** | [`@zamdevio/gform-core`](https://www.npmjs.com/package/@zamdevio/gform-core) | Same engine (also `gform/core`) |

**Use only with forms you own or are explicitly authorized to test or submit.**

## Why GForm

Typical Google Forms automation is glued to one form, one hard-coded answer set, or one browser setup. When the form changes or a run fails, you get a stack trace and little else.

GForm’s model:

- A form becomes a **portable YAML contract** under `$GFORM_HOME/forms/`
- **Inspection** discovers live structure and risk flags (login, captcha, file upload, closed, …)
- **Verification** checks the local contract — and can sync safe updates from the live form
- **Execution** supports policies, answer pools, variants, repeat, concurrency, auth, and file sources
- Failures stay **inspectable**: manifests, screenshots, traces, history, reason codes, and child runs

Google Forms is an external browser UI. Reliability has honest limits — see [Limitations](docs/limitations.md) and the [reliability roadmap](docs/roadmap.md).

---

## Real workflow

```bash
gform init 'https://docs.google.com/forms/d/e/…/viewform' -n <form>
gform edit <form> --ask
gform inspect <form>
gform verify <form> --check
gform run <form> --policy demo
gform run last
```

Long names help discovery. Short aliases match terminal muscle memory:

```bash
gform ls
gform v <form>
gform insp <form>
gform ver <form>
gform auth ls
gform auth ver
gform br ls
gform run v
```

| Alias | Canonical |
|-------|-----------|
| `ls` | `list` |
| `v` | `view` |
| `insp` | `inspect` |
| `ver` | `verify` |
| `rm` | `delete` |
| `br` | `browsers` |
| `rs` | `restore` |
| `pol` | `policies` |
| `ren` | `rename` |
| `run ls` / `run v` / `run rm` | `run list` / `view` / `delete` |
| `auth ls` / `v` / `rm` / `ver` / `cre` / `act` | auth subcommands |
| `br ls` / `chk` / `def` / `set` | browsers subcommands |

Full map: [docs/commands/help.md](docs/commands/help.md).

---

## Capability overview

| Capability | Docs |
|---|---|
| Declarative YAML forms | [schema](docs/schema.md) · [concepts](docs/concepts.md) |
| Live inspection | [inspect](docs/commands/inspect.md) · [inspect & verify](docs/inspect-verify.md) |
| Local + live verification | [verify](docs/commands/verify.md) |
| Answer pools & variants (`rotate` / `random` / `zip`) | [repeat](docs/repeat.md) |
| Repeat & concurrency (max 16 workers) | [repeat](docs/repeat.md) · [run](docs/commands/run.md) |
| Duplicate protection (`--once`, `--skip-duplicates`, `unique`) | [repeat](docs/repeat.md) |
| Named policies (`safe` / `demo` / `load` / `watch`) | [policies](docs/policies.md) |
| Auth profiles | [auth](docs/auth.md) |
| File sources: `local` · `gdrive` · `remote` | [file uploads](docs/file-uploads.md) |
| Headed human assist (soft walls) | [limitations](docs/limitations.md) |
| Artifacts, history, screenshots, Playwright traces | [artifacts](docs/artifacts.md) |
| Browser discovery (incl. WSL) | [browsers](docs/browsers.md) |
| System doctor | [doctor](docs/doctor.md) |
| Core SDK | [architecture](docs/architecture.md) |

---

## Example output

Illustrative — values vary by form and host:

```text
✓ <form> → ~/.local/share/gform/forms/<form>.yaml · in sync with live form
```

```text
✓ <form> · 5× · ✓5 ✗0 ⊘0
id  a3f9c1e2b4d60718
→   gform run view a3f9c1e2b4d60718
```

---

## Installation

**Requirements:** Node.js **≥ 20**, a Chromium-family browser for Playwright (and preferably system Chrome for Google sign-in).

```bash
# published CLI
pnpm add -g @zamdevio/gform
# or: npm i -g @zamdevio/gform

pnpm exec playwright install chromium
```

From this repository:

```bash
pnpm install
pnpm exec playwright install chromium
pnpm build
pnpm i -g .
```

Data lives under `~/.local/share/gform/` on Linux/WSL by default (override with `GFORM_HOME`). On macOS/Windows the default is the native app-data folder — see [platform](docs/platform.md).

On WSL, prefer a **Linux** Chrome install for auth and headed runs — Windows `.exe` paths are often discovered but not CDP-controllable. See [browsers](docs/browsers.md) and [doctor](docs/doctor.md).

---

## Safety and authorization

> Use GForm only with forms you own or are explicitly authorized to test or submit.

- GForm does **not** bypass Google authentication
- GForm does **not** defeat captchas or access controls
- Soft walls (CAPTCHA, login, validation, some file UIs) may require a **visible** headed browser and a human on a TTY
- Google may throttle, alter, or block automated browser behavior
- You are responsible for submission volume and form-owner permission

---

## Reliability model

| Layer | What it means |
|---|---|
| **Deterministic GForm behavior** | Config load, Zod verify, pool/variant allocation, artifact layout, reason codes |
| **External Google UI** | DOM, pickers, throttling, and page flows can change without notice |
| **Headed assist** | Soft walls pause on TTY + headed; you finish the step, press Enter |
| **Headless** | Soft walls fail with a clear tip — never fake success |
| **Hard failures** | Closed forms, already-responded, timeouts — stop, keep artifacts |
| **Diagnosis** | Prefer `gform run view <id>`, screenshots, `--pw-trace`, and `run.log` over guessing |

Planned reliability work (pressure harness, upload hardening, batch log aggregation): [docs/roadmap.md](docs/roadmap.md).

---

## Documentation map

| Journey | Page |
|---|---|
| Getting started | [guide](docs/guide.md) · [install](docs/install.md) |
| Concepts | [concepts](docs/concepts.md) |
| Commands | [commands/](docs/commands/README.md) |
| Form YAML | [schema](docs/schema.md) |
| Inspection & verification | [inspect-verify](docs/inspect-verify.md) |
| Running forms | [commands/run](docs/commands/run.md) |
| Repeats, pools, variants | [repeat](docs/repeat.md) |
| Authentication | [auth](docs/auth.md) |
| Files & content sources | [file-uploads](docs/file-uploads.md) |
| Policies | [policies](docs/policies.md) |
| Artifacts & debugging | [artifacts](docs/artifacts.md) |
| Browser setup | [browsers](docs/browsers.md) · [doctor](docs/doctor.md) |
| Platforms | [platform](docs/platform.md) |
| Limitations | [limitations](docs/limitations.md) |
| Roadmap | [roadmap](docs/roadmap.md) |
| Architecture & SDK | [architecture](docs/architecture.md) |
| Agents / power users | [agents](docs/agents.md) |
| Contributing | [CONTRIBUTING.md](CONTRIBUTING.md) |

Local docs site: `pnpm docs:dev` → http://localhost:8285  
Prod: https://thegform.pages.dev

---

## Development and monorepo layout

```text
packages/core   @zamdevio/gform-core — engine (config, runner, inspect, artifacts)
packages/cli    Commander host + interactive edit --ask
apps/docs       VitePress → thegform.pages.dev (syncs from docs/)
docs/           canonical user documentation
maintainer/     contributor maps & phases (not published)
forms/          starter `_template.yaml` shipped with the root package — not runtime library
profiles/       unused stub (future answer snippets); runtime auth lives in $GFORM_HOME/auth/
```

| Published | Internal |
|---|---|
| `gform` (CLI bin + `gform/core` re-export) | `packages/cli` workspace package |
| `@zamdevio/gform-core` | `maintainer/`, `apps/docs` build app |
| `forms/_template.yaml` in npm `files[]` | `profiles/` (not loaded at runtime) |

Contributor notes: [CONTRIBUTING.md](CONTRIBUTING.md) · [maintainer/](maintainer/README.md).
