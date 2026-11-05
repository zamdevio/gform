---
layout: home

title: Portable Google Forms automation
description: "Portable, observable Google Forms automation from the terminal — YAML contracts, live inspection, auth profiles, file uploads, batch execution, and run artifacts."

hero:
  name: GForm
  text: Google Forms, treated like code
  tagline: Inspect a live form, capture it as YAML, verify its contract, run it with reusable auth, and audit every result — from the terminal.
  image:
    src: /gform.svg
    alt: GForm
  actions:
    - theme: brand
      text: Get started
      link: /install
    - theme: alt
      text: Guide
      link: /guide
    - theme: alt
      text: GitHub
      link: https://github.com/zamdevio/gform

features:
  - title: Portable YAML contracts
    details: A new Google Form is a new YAML file — not a new code path. Shared engine, reusable configs.
  - title: Inspect and verify
    details: Discover live structure and risk flags, then Zod-check your contract — or sync safe updates with verify --check.
  - title: Auth when you need it
    details: Create a Google session once with gform auth create; later runs reuse --auth or --profile.
  - title: Files and content sources
    details: local, Google Drive, and remote sources with MIME and size gates — plus headed assist when Google’s UI requires a human.
  - title: Repeat and concurrency
    details: Pools, rotate/random/zip variants, repeat, and up to 16 workers — with policies like safe, demo, load, and watch.
  - title: Artifacts you can audit
    details: Manifests, config snapshots, screenshots, Playwright traces, history, and reason codes under $GFORM_HOME.
  - title: Human-assist boundaries
    details: Soft walls pause on a headed TTY. No CAPTCHA bypass. Hard walls stop with a reason and keep run state.
  - title: Core SDK
    details: "@zamdevio/gform-core is the same engine the CLI uses — also available as gform/core."
---

## Install

```bash
pnpm add -g @zamdevio/gform
# or: npm i -g @zamdevio/gform
pnpm exec playwright install chromium
```

From the repo: `pnpm install && pnpm build && pnpm i -g .` — details in [Install](/install).

## Quick start

```bash
gform init 'https://docs.google.com/forms/d/e/…/viewform' -n <form>
gform edit <form> --ask
gform inspect <form>
gform verify <form> --check
gform run <form> --policy demo
gform run last
```

**Use only with forms you own or are explicitly authorized to test or submit.**

## Explore

| Topic | Link |
|-------|------|
| [Install](/install) | Node, Playwright, `GFORM_HOME` |
| [Guide](/guide) | First form lifecycle |
| [Concepts](/concepts) | Contracts, pools, policies, artifacts |
| [Commands](/commands/) | Full CLI reference |
| [Schema](/schema) | Form YAML |
| [Inspect & verify](/inspect-verify) | Live metadata and sync |
| [File uploads](/file-uploads) | local / gdrive / remote |
| [Artifacts](/artifacts) | Runs, traces, restore |
| [Limitations](/limitations) | Soft vs hard walls |
| [Roadmap](/roadmap) | Reliability phases |
| [Architecture](/architecture) | Core / CLI / SDK |
