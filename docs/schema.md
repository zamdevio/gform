# Schema

Form YAML contract for **gform**. This is the page agents and humans should learn first when editing answers. Command UX (`gform edit`, `--ask`, editors) lives in [commands/edit](./commands/edit.md) — keep that page for *how* to open/save, not for field tables.

- Docs: [thegform.pages.dev/schema](https://thegform.pages.dev/schema)
- Zod source: [`packages/core/src/config/schema.ts`](https://github.com/zamdevio/gform/blob/main/packages/core/src/config/schema.ts)

`gform verify`, `edit --ask` **Save**, and `run` all enforce this shape. Unknown keys are **rejected**.

Every write from `init` / `edit --ask` save / `restore` stamps a short header that points here.

## Top-level file

| Field | Required | Notes |
|---|---|---|
| `name` | yes | Library id; must not be a reserved run subcommand (`list`, `ls`, `show`, `sh`, `last`) |
| `url` | yes | Absolute Google Forms `viewform` URL |
| `description` | no | Free-text summary for humans / agents |
| `tags` | no | String labels (listing / filter later) |
| `schemaVersion` | no | Optional integer when you break your own conventions |
| `options` | no | Defaults applied when omitted |
| `steps` | yes | At least one step |

```yaml
# gform form — https://thegform.pages.dev/schema
# agents — https://thegform.pages.dev/agents
# …

name: contact
url: https://docs.google.com/forms/d/e/…/viewform

options:
  headed: false
  variantMode: rotate

steps:
  - action: text
    question: Name
    value: Ada
  - action: submit
```

## `options` (form config — not run `--policy`)

Run presets (`safe` / `demo` / `load` / `watch`) are CLI `--policy` only. Form YAML owns variants, unique rules, and **starters**.

| Key | Default | Role |
|---|---|---|
| `headed` | `false` | **Starter** for headed launch. Applies only when CLI `--headed` / headed `--policy` did not set it. Run intro shows source. |
| `repeat` | *(omit)* | Optional **starter** for `-r`. CLI `-r` / policy win when set. |
| `variantMode` | `rotate` | How step `pool`s pick across repeats: `rotate` · `random` · `zip` (equal-length persona rows) |
| `unique` | *(omit)* | `{ scope: history\|batch, fields: [question titles…] }` — skip when those resolved answers already succeeded (independent of `--once` / `-sd`). |
| `slowMo` | `100` | Playwright slow-mo ms |
| `timeoutMs` | `30000` | Navigation / action timeout |
| `locale` | `en-US` | Forms UI + browser locale (`hl=` + Playwright) |
| `labels` | engine defaults | Optional button label overrides: `next` / `back` / `submit` string arrays |

**Starter precedence (highest wins):** explicit CLI → named `--policy` → form YAML → engine default. Never silent YAML overrides — see [commands/run](./commands/run.md).

### `unique` detail

```yaml
options:
  unique:
    scope: history   # or batch
    fields: [Email, Name]
```

| `scope` | Blocks when |
|---|---|
| `history` | Same field values already succeeded in past runs **or** this batch |
| `batch` | Same field values collide **inside this `--repeat` wave only** |

Always enforced when set — separate from whole-payload `--skip-duplicates` / `--once`.

## `steps` (discriminated by `action`)

Every step may include optional `note` (docs only — ignored by fill).

| Action | Fields | Notes |
|---|---|---|
| `text` | `question`, `value`, optional `pool` | Short / paragraph / date-time-as-text |
| `radio` | `question`, `value`, optional `pool` | Single choice, linear scale, star rating |
| `select` | `question`, `value`, optional `pool` | Dropdown |
| `checkbox` | `question`, `values[]`, optional `pools[]` | Multi-select; `pools` = one pool **per value slot** |
| `next` / `back` | — | Multi-section navigation |
| `submit` | — | Final submit |
| `file` | `question`, optional `path` / `url` / `pool` / `urls` / `accept` / `message` | File upload: try `setInputFiles` when a real input exists; else headed+TTY assist. Remote `url` is fetched once into `$GFORM_HOME/cache/files`. `accept` (pdf, image, `.png`, …) overrides live Forms categories when set. Mime-checked on verify / edit / run. |
| `pause` | optional `message` | Soft-wall wait for the operator (TTY) |
| `wait` | `ms` (default `1000`) | Sleep between steps |

### File uploads

```yaml
- action: file
  question: Resume
  path: ./files/resume.pdf
  accept: [pdf]
```

```yaml
- action: file
  question: Photo
  url: https://example.com/avatar.png
  accept: [image]
```

Omit `path`/`url` for assist-only (operator uploads in the headed browser — headless fails with `assist-headed-required`). Drive / My Drive picks are detected as **assisted** with filename metadata when possible; **bytes are not copied from the DOM** (no File path). Persisting a Drive file would need a separate authenticated download (not shipped). Local `path:`/`url:` copies into `artifacts/<id>/content/`. Status on `gform run show`: **uploaded** / **assisted** / **skipped**.

### Pools

```yaml
- action: radio
  question: "Age range?"
  value: "18-25"
  pool: ["18-25", "26-35", "36-45"]
```

```yaml
- action: checkbox
  question: "Skills"
  values: ["Python"]
  pools:
    - ["Python", "Go", "Rust"]
```

- `pool` — single-answer steps (`text` / `radio` / `select` / `file` paths)
- `urls` — `file` remote URL pool (same variant rules)
- `pools` — checkbox only; length should match how you vary each slot across repeats
- Without pools, `--repeat` + `--skip-duplicates` mostly skips (same fingerprint)

See [repeat](./repeat.md).

## Variant modes

| Mode | Behavior |
|---|---|
| `rotate` | Deterministic: run index `i` → `pool[i % length]` |
| `random` | Pick randomly each run |
| `zip` | Shared index: every pooled field takes slot `i` (`name[i]` with `email[i]`). Needs ≥1 pool and **equal lengths** — mismatch → hard error on verify / load / run. |

```yaml
options:
  variantMode: zip

steps:
  - action: text
    question: Name
    value: Ada
    pool: [Ada, Grace, Alan]
  - action: text
    question: Email
    value: ada@example.com
    pool: [ada@example.com, grace@example.com, alan@example.com]
```

`-r 3` → three personas. Preview rows with `gform show`. Agents must **ask** before assuming zip vs rotate/random. Optional later sugar: top-level `rows:` / `personas:` (expands to the same pools — not shipped).

## How validation runs

| Surface | When |
|---|---|
| `gform verify <form>` | Explicit Zod check |
| `edit --ask` → **Save** / Preview | Zod before write; Preview shows validity |
| `gform run` | Loads via the same schema |

Fail closed on unknown keys and bad types — fix YAML, do not invent fields. `variantMode: zip` with unequal pool lengths fails **verify** / **run** (Zod still loads so `gform show` can diagnose).

## Related

- [agents](./agents.md) — flags, auth, artifacts, JSON mastery
- [commands/edit](./commands/edit.md) — open YAML / `--ask`
- [commands/verify](./commands/verify.md) — CLI verify
- [repeat](./repeat.md) — pools across repeats
- [commands/run](./commands/run.md) — provenance + policies
- [commands/init](./commands/init.md) — scaffold from a live form
