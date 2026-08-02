# inspect

Fetch public form metadata and risk flags — no browser, no submit. Reads public HTML / embedded form data only.

## basic usage

```bash
gform inspect contact
gform inspect ./forms/contact.yaml
gform inspect 'https://docs.google.com/forms/d/e/…/viewform'
gform insp contact                   # alias
```

Pass a **URL** directly, or a form name/path (gform loads the YAML and inspects its `url:` field).

## risk flags

The output includes a **Flags** section:

| flag | meaning |
|---|---|
| `fillable` | form looks open for responses |
| `closed` | owner closed the form |
| `loginWall` | sign-in required to view |
| `alreadyResponded` | limit-to-1 signal for current session context |
| `fileUpload` | has file-upload questions |
| `invisibleCaptcha` | invisible captcha attribute on submit |

Also shows question count, types breakdown, and a question list (respects global `-T` / `-F` list limits).

`gform run` inspects first (unless `--skip-inspect`), then probes the live page after open. Hard walls abort; soft walls may assist. See [limitations.md](../limitations.md).

## JSON output

```bash
gform inspect contact --json
gform inspect contact -j
```

Machine-readable inspection object — useful for scripting preflight checks.

## when to inspect

| situation | command |
|---|---|
| before first run on a new form | `gform inspect <name>` |
| owner may have closed the form | quick `inspect` |
| planning `--auth` | check `loginWall` |
| planning `--strict` or `safe` policy | check `invisibleCaptcha` |
| comparing URL vs saved YAML | inspect the URL directly |

## gotchas

- Inspect does **not** invent "limit to 1 response" from opaque signals — only reports what public HTML shows.
- `--policy` on `gform list` fetches the same live flags per form (slower). `inspect` is the single-form deep dive.
- Closed / login-wall forms can still be scaffolded with `gform init` — inspect tells you what run will hit.

## related

- [run.md](./run.md) — preflight + execute
- [list.md](./list.md) — `list --policy` for all forms
- [limitations.md](../limitations.md) — wall behavior
- [init.md](./init.md) — scaffold from URL
- [verify.md](./verify.md) — offline schema check
