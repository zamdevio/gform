---
layout: home

title: Portable Google Forms automation
description: "YAML + Playwright CLI for Google Forms you own — inspect, init, edit, verify, and run with soft-wall human assist."

hero:
  name: GForm
  text: Automate forms you own
  tagline: A TypeScript CLI that inspects Google Forms, writes YAML configs, and runs submissions with soft-wall human assist when the browser needs you.
  image:
    src: /gform.svg
    alt: GForm
  actions:
    - theme: brand
      text: Get started
      link: /guide
    - theme: alt
      text: Commands
      link: /commands/
    - theme: alt
      text: GitHub
      link: https://github.com/zamdevio/gform

features:
  - title: YAML forms
    details: One shared engine. A new Google Form is a new YAML file — not a new code path.
  - title: Soft-wall assist
    details: CAPTCHA, login, and validation pause on a headed TTY. You finish the step, press Enter, and the run continues.
  - title: Run artifacts
    details: Every run writes manifests, screenshots, and history under $GFORM_HOME so you can audit what happened.
  - title: Named policies
    details: Presets like safe, demo, load, and watch merge cleanly with CLI flags for repeatable automation.
  - title: Auth when needed
    details: Create a Google session once with gform auth create; later runs reuse --auth or --profile.
  - title: Core SDK
    details: "@zamdevio/gform-core is the same engine the CLI uses — also available as gform/core from the root package."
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

## Explore

| Topic | Link |
|-------|------|
| [Guide](/guide) | Day-to-day usage |
| [Commands](/commands/) | init, edit, verify, run, and more |
| [Portable paths](/portable) | XDG home + form lookup |
| [Artifacts](/artifacts) | Runs, submit outcomes, answers |
| [Policies](/policies) | Named presets |
| [Auth](/auth) | Google session |
| [Limitations](/limitations) | Soft vs hard walls |
| [Architecture](/architecture) | Core / CLI split |
