# Architecture

## Goal

One shared automation engine. Many form configs. New Google Form = new YAML, not new code.

## Components

```text
bin/gform.ts          CLI entry (compiled to dist/bin/gform.js)
src/cli.ts            commander: list | init | add | run | auth | …
src/config/
  schema.ts           Zod: FormConfig, options, steps
  load.ts             resolve path, parse YAML, validate
src/engine/
  browser.ts          Playwright launch + optional storageState auth
  actions.ts          radio | checkbox | text | select | next | submit | …
  runner.ts           open URL → execute steps → artifacts on failure
  init.ts             scaffold YAML from public form metadata
  inspect.ts          FB_PUBLIC_LOAD_DATA_ + risk flags
forms/*.yaml          per-form answers (the reuse surface)
~/.local/share/gform/ XDG data home (auth, forms library, artifacts, history)
```

## Data flow

```text
forms/foo.yaml  (or $GFORM_HOME/forms/foo.yaml)
      │
      ▼
config/load  ──zod──► FormConfig
      │
      ▼
engine/runner
      │
      ├─ browser.launch (+ storageState only if CLI --auth)
      ├─ page.goto(url)
      └─ for step in steps: actions.runStep(page, step)
```

## Why Playwright (not raw POST)

Google Forms UI is multi-page JS. A `/formResponse` POST needs hidden `entry.*` IDs and page history that break when the owner edits the form. Playwright follows visible controls — slower to run, easier to maintain.

## Reusability rules

1. Engine knows **actions**, not business answers
2. Form YAML owns URL + ordered answers
3. Auth is optional and CLI-opt-in (`--auth`)
4. Button labels are configurable for locale
5. CLI stays thin; logic lives in `engine/` + `config/`

## Extension points

- more actions (`date`, `grid`)
- richer `gform init` (section page breaks, better pools)
- CAPTCHA is **not** an extension target (see LIMITATIONS)
