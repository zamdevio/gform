# Architecture

## Goal

One shared automation engine. Many form configs. New Google Form = new YAML, not new code.

## Monorepo

```text
packages/core/src/     @zamdevio/gform-core — config, engine, paths, utils
packages/cli/src/      commander commands + edit/--ask UI
dist/cli.js            published bin (tsup)
docs/                  user docs
maintainer/            contributor systems / phases
forms/                 repo examples / starter (_template.yaml) — not core source
profiles/              repo examples (answer snippets) — not core source
```

Publish: root package `gform` (CLI + `gform/core` export). Standalone SDK name: `@zamdevio/gform-core`.

## Data flow

```text
$GFORM_HOME/forms/foo.yaml  (or optional ./forms/)
      │
      ▼
@zamdevio/gform-core load  ──zod──► FormConfig
      │
      ▼
@zamdevio/gform-core runner
      │
      ├─ browser.launch (+ storageState only if CLI --auth)
      ├─ page.goto(url)
      └─ for step in steps: actions.runStep(page, step)
```

## Why Playwright (not raw POST)

Google Forms UI is multi-page JS. A `/formResponse` POST needs hidden `entry.*` IDs and page history that break when the owner edits the form. Playwright follows visible controls — slower to run, easier to maintain.

## Reusability rules

1. Core knows **actions**, not business answers
2. Form YAML owns URL + ordered answers
3. Auth is optional and CLI-opt-in (`--auth`)
4. CLI stays thin; logic lives in `@zamdevio/gform-core`
5. Interactive `--ask` UI lives in `packages/cli` (no commander in core)
