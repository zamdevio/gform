# Phase: `gform export` (library → disk)

> **Status:** **Draft** — not the next product wave. Prefer-ask + debug shipped ([`../systems/cli/prefer-ask.md`](../systems/cli/prefer-ask.md), [`../systems/core/debug.md`](../systems/core/debug.md)). Schedule export when product bandwidth allows; parallel OK if export stays CLI/library-scoped.

**Goal:** Symmetrical library I/O. **`gform add` already imports** (validate + install into `$GFORM_HOME/forms/`). **`gform export`** is the outbound twin — copy a library form (or several) out with clear destination rules, pretty re-serialize options, and machine-friendly stdout. **No `gform import` command** — document `add` as the import path (help / docs / agents); optional later help alias text only, never a second verb.

**Why:** Operators and agents already `init` / `edit` in the library; sharing a form with a teammate, committing a copy into a repo, or piping YAML into another tool still means hand-copying paths. Export makes that a first-class, non-destructive read of the library.

**Not this phase:** publishing to npm; cloud sync; rewriting `url` / credentials; CAPTCHA anything; form pickers (those ride [`policy.md`](policy.md) P1 — export may reuse a picker later once view lands).

---

## Product north star

```bash
gform add ./forms/contact.yaml          # import → library
gform export contact -o ./share/contact.yaml
gform export contact --stdout | pbcopy  # pipe
gform export contact survey -o ./forms/ # multi → directory
```

Agent / human flow: inspect library with `list` → `export` for a portable file → teammate `add`s it back (or runs from path).

---

## Decisions (locked for this draft)

| Topic | Decision |
|-------|----------|
| Import verb | **`add` only** — no `import` command. Docs/help: “add = install into library (import).” |
| Export source | Library name or resolvable form path (same lookup as `edit` / `run`). |
| Default destination | If no `--out` / `--stdout`: write `./forms/<name>.yaml` (create `forms/` if needed). Matches init `--cwd` mental model. |
| Overwrite | Refuse existing file unless `--force`. |
| Bytes vs pretty | Default **pretty**: load via Zod → stamp canonical header → emit YAML. `--raw` copies library file bytes unchanged (fast path / preserve hand comments beyond stamp). |
| Stdout | `--stdout` (or `-o -`) writes YAML to stdout; human success logs go to stderr (quiet/json respectful). |
| Multi | One invocation may take **multiple form args**; with several names, `--out` must be a **directory** (or omit → `./forms/`). |
| `--all` | Export every library form into `--out` dir (default `./forms/`). Skip reserved-name collisions N/A (already blocked at add). |
| Rename on export | `--save-as <name>` only for **single** form; rewrites YAML `name:` + output basename. |
| JSON | `--json` reports `{ name, path?, bytes }` (path omitted for stdout). |
| Pickers | Optional later: no-arg `export` on TTY picks a form — **after** policy P1 picker façade exists. v1 requires `<form…>`. |
| Alias | Short `x` or none — decide in implementation wave; never shadow `run` reserved names. |

---

## CLI surface (target)

```bash
gform export <form> [forms…] [options]
```

| Flag | Role |
|------|------|
| `-o, --out <path>` | File (single) or directory (multi / `--all`). `-` = stdout. |
| `--stdout` | Same as `-o -`. |
| `-f, --force` | Overwrite existing destination file(s). |
| `--raw` | Copy library bytes; skip Zod reload + restamp. |
| `--pretty` | Explicit default — Zod load + `stampFormYaml` + dump. |
| `-a, --save-as <name>` | Single-form only; output basename + YAML `name:`. |
| `--all` | Every library form → out dir. |
| `--forms-dir <dir>` | Lookup override (source resolution). |
| `-j, --json` | Machine receipt (global `-j` OK). |

**Examples:**

```bash
gform export contact
gform export contact -o ~/Desktop/contact.yaml
gform export contact --stdout
gform export contact --raw -o ./backup/contact.yaml
gform export contact --save-as client-intake -o ./handoff.yaml
gform export contact survey feedback -o ./forms/
gform export --all -o ./forms-backup/
gform export contact -j
```

**Exit / errors:** missing form → clear ConfigError; multi + file `--out` → error; `--save-as` with multi → error; existing file without `--force` → refuse (path named).

---

## Core placement

| Piece | Home |
|-------|------|
| `exportForm` / `exportForms` | `packages/core/src/engine/library/` (alongside `addFormToLibrary`) |
| Types | `packages/core/src/types/library/` (or extend existing library types) |
| CLI | `packages/cli/src/commands/export/` + register + help appendix + docs |
| Docs | `docs/commands/export.md`; note on `add.md` (“import into library”); `docs/agents.md` golden path |

Reuse: `resolveFormPath`, `loadFormConfig`, `stampFormYaml`, `formsLibraryDir`, listing/logger patterns from `add`.

---

## Waves

### E0 — Single-form export

1. Core `exportForm({ target, outPath?, stdout?, force?, raw?, saveAs?, lookup? })`.
2. CLI command + help + `docs/commands/export.md`.
3. Default `./forms/<name>.yaml`; `--force` / `--stdout` / `--raw` / `--pretty` / `--save-as`.
4. Tests: pretty restamp, refuse overwrite, stdout path omitted in JSON.

**Done:** one form round-trips `export` → `add --force` without schema drift.

### E1 — Multi + `--all`

1. Multiple args; `--out` directory rule.
2. `--all` from library listing.
3. Partial failure policy: **fail fast** on first error (v1); document; optional `--continue-on-error` later if pain shows.

**Done:** `export a b -o ./forms/` and `export --all -o ./backup/` green.

### E2 — Docs / agents / polish

1. `add.md` + `agents.md` + guide: add = import, export = outbound.
2. Sidebar / help appendix / optional short alias.
3. Optional TTY picker when no args — **only if** policy P1 pickers already shipped.

**Done:** agents can discover export from agents.md in one scan.

---

## Soft / hard walls

Unchanged. Export never opens a browser or submits.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Wave checklist |
| [`policy.md`](policy.md) | **Next product wave** (view); export may reuse pickers after P1 |
| [`active-phase.md`](active-phase.md) | Sequencing — export drafted, not ahead of P1 |
| [`shipped/core/parse.md`](../shipped/core/parse.md) | Form model already feeds honest YAML |
| `docs/commands/add.md` | Import twin — update in E2 |

---

## Out of scope / later

- `gform import` synonym command (help text pointing at `add` is enough)
- Zip/tar bundles of many forms
- Exporting artifacts / run history (different surface — `run view` / restore)
- Mutating remote Google Forms
