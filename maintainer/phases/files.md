# Phase: `gform files` (upload library + short YAML paths)

> **Status:** **Landed** — `$GFORM_HOME/files/` + YAML `files:<name>` + `gform files` list/add/view/delete + edit `--ask` library picker.

**Goal:** Stop forcing long relative / absolute paths for every `action: file` local source. Operators install bytes once into the files library, then reference them with a short, portable prefix that resolves under `$GFORM_HOME` (same home as forms / artifacts).

**Not this phase:** Drive picker automation; inventing accept lists; cloud sync of uploads; treating `files:` as a remote URL scheme; **auto-rewriting YAML `accept` on run** (use `verify --check` instead).

---

## Product north star

```bash
gform files add ./path/to/<file>
# → $GFORM_HOME/files/<name>

# form.yaml
source:
  type: local
  path: files:<name>

gform files ls
gform edit <form> --ask   # pick from library when setting file source
gform verify <form>
```

Agent / human flow: `files add` → paste `files:<name>` into YAML (or pick in edit) → `verify` / `run` resolve from the library regardless of cwd.

---

## Accept hygiene (locked)

| Option | Decision |
|--------|----------|
| Auto-widen YAML on run | **No** — form YAML is operator-owned; mid-run mutation is surprising |
| Guide | **Yes** — mime / empty-accept tips point at `gform verify <form> --check -A` |
| Safe apply | Existing `verify --check` widen-only + confirm / `-y` |

---

## Decisions (locked)

| Topic | Decision |
|-------|----------|
| Prefix | **`files:<name>`** (literal string prefix, case-insensitive). Not `files://`. |
| Name | Bare filename only — `basename`; reject `..`, `/`, nested dirs. |
| Home | `$GFORM_HOME/files/` created by `ensureGformLayout`. |
| CLI | Group `gform files` with `list` / `add` / `view` / `delete` (+ aliases `ls` / `v` / `rm`). |
| Edit | `--ask` file source offers **gform files** picker → writes `files:<name>`. |
| Overwrite | `files add --force` required to replace. |
| Resolve | Same path as other local sources inside `resolveContent` — before cwd join. |
| Cache | Unchanged — remote/gdrive still use `$GFORM_HOME/cache/files`. Library ≠ cache. |

---

## CLI surface

```bash
gform files list|ls
gform files add <path> [--as <name>] [-f]
gform files view|v <name>
gform files delete|rm <name> [-y]
```

---

## Core placement

| Piece | Home |
|-------|------|
| Prefix constant | `shared/constants/files.ts` → `FILES_LIBRARY_PREFIX` |
| Path helper | `paths/home.ts` → `filesLibraryDir` |
| Resolve / ops | `content/files/` |
| Hook | `content/resolve.ts` |
| Types | `types/files/` |
| Edit picker | `packages/cli/src/edit/files.ts` |

---

## Done when

1. `files:<name>` resolves under `$GFORM_HOME/files/<name>` from any cwd.
2. Traversal / nested names hard-fail with a clear error.
3. `gform files add|ls|v|rm` works; aliases expand; help uses placeholders; bare `gform files` prints help and exits **0** (same as `auth` / `br` / `clean`).
4. `edit --ask` can pick library files.
5. Accept drift → tip `verify --check -A` (no run-time YAML rewrite).
6. Gate: typecheck, test, knip, madge:circular, build.

---

## Soft / hard walls

Unchanged. Files library only supplies bytes for `setInputFiles` / assist — never bypasses CAPTCHA or Drive UI.

---

## Maintainer links

| Doc | Role |
|-----|------|
| This file | Files library checklist |
| [`../systems/core/paths.md`](../systems/core/paths.md) | `$GFORM_HOME` layout |
| [`active-phase.md`](active-phase.md) | Sequencing |
| [`parse.md`](parse.md) | W2 checkbox_grid (same push) |
