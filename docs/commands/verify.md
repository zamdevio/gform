# verify

Zod-check form YAML against the gform schema. Same validation layer `gform run` uses before opening a browser.

## verify one form

```bash
gform verify contact
gform verify ./forms/contact.yaml
gform ver contact                    # alias
```

Prints success with the resolved path, or an error with the schema failure reason. Exit code 1 on failure.

## verify entire library

```bash
gform verify
```

Omit the target to check **every** form in `$GFORM_HOME/forms/`. Useful after bulk edits or before a release.

```bash
gform verify --forms-dir ./forms     # check forms under a custom root
```

## when to run verify

| moment | why |
|---|---|
| after `gform init` or hand-editing YAML | catch typos before run |
| in CI / pre-commit | block broken configs |
| after `gform restore` | confirm snapshot is still valid |
| before `gform add` | add runs verify internally, but explicit check is faster |

Verify is **offline** — no network, no browser. For live risk flags (captcha, closed, login wall), use [inspect.md](./inspect.md).

## what it checks

- required fields (`name`, `url`, `steps`)
- step action types and shapes (including `file` `source.type` local|gdrive|remote)
- option types and ranges
- pool / unique field syntax
- file content gates when a local/remote source is set (mime / `maxBytes`); **gdrive** fetch is deferred to `run --auth`

It does **not** check whether answers match live form questions — that's a runtime concern. File behavior map: [file-uploads](../file-uploads.md).

## gotchas

- Name lookup follows the same path as `run` (cwd `./forms/` then library). See [portable.md](../portable.md).
- `gform verify` with no forms installed prints "Nothing to verify." and exits 0.
- Fixing verify errors in a library form does not require `gform add` again — you're editing in place.

## related

- [inspect.md](./inspect.md) — live metadata and risk flags
- [file-uploads.md](../file-uploads.md) — file source / assist / Drive
- [add.md](./add.md) — install after verify passes
- [run.md](./run.md) — execute
- [edit.md](./edit.md) — fix schema issues
