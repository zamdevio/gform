---
layout: home

title: gform — Portable Google Forms automation
description: "YAML + Playwright CLI for Google Forms you own — inspect, init, edit, verify, and run with soft-wall human assist."

hero:
  name: gform
  text: Automate forms you own
  tagline: TypeScript CLI + YAML configs. Soft walls pause for you; hard walls stop with a reason and keep run state.
  image:
    src: /gform.svg
    alt: gform
  actions:
    - theme: brand
      text: Get started
      link: /GUIDE
    - theme: alt
      text: Limits
      link: /LIMITATIONS
    - theme: alt
      text: GitHub
      link: https://github.com/zamdevio/gform

features:
  - title: YAML forms
    details: One shared engine. New Google Form = new YAML, not new code.
  - title: Soft-wall assist
    details: CAPTCHA, login, and validation pause on a headed TTY — you finish, press Enter, continue.
  - title: Artifacts
    details: Every run writes manifests, screenshots, and history under $GFORM_HOME.
  - title: Policies
    details: Named presets (safe, demo, load, watch) merge cleanly with CLI flags.
  - title: Auth when needed
    details: Interactive gform auth login once; later runs reuse cookies with --auth.
  - title: Core SDK
    details: "@zamdevio/gform-core — same engine the CLI uses; also gform/core from the root package."
---

## Install

```bash
pnpm i -g gform
# or from this repo:
pnpm install && pnpm build && pnpm i -g .
pnpm exec playwright install chromium
```

## Quick start

```bash
gform init 'https://docs.google.com/forms/d/e/…/viewform' --name contact
gform edit contact --ask
gform verify contact
gform run contact --policy demo
gform run last
```

## Docs

| Topic | Link |
|-------|------|
| [Guide](/GUIDE) | Day-to-day usage |
| [Portable paths](/PORTABLE) | XDG home + form lookup |
| [Artifacts](/ARTIFACTS) | Runs, submit outcomes, answers |
| [Policies](/POLICIES) | Named presets |
| [Auth](/AUTH) | Google session |
| [Limitations](/LIMITATIONS) | Soft vs hard walls |
| [Architecture](/ARCHITECTURE) | Core / CLI split |
