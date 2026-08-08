# files

Manage upload files in the global library (`$GFORM_HOME/files/`). Reference them from form YAML with a short prefix instead of long relative paths.

## basic usage

```bash
gform files add ./path/to/<file>
gform files ls
gform files v <name>
gform files rm <name> -y
```

Aliases: `ls` → `list`, `v` → `view`, `rm` → `delete`.

## yaml path

```yaml
- action: file
  question: <Question title>
  source:
    type: local
    path: files:<name>
```

`files:<name>` resolves to `$GFORM_HOME/files/<name>` from any cwd. Names are bare filenames only — no `..` or nested directories.

`gform edit <form> --ask` can pick from the files library when setting a local source.

## accept lists

Do **not** expect runs to rewrite YAML `accept`. After the form owner changes allowed types, sync manually:

```bash
gform verify <form> --check -A
gform ver <form> --check -A -y    # apply without confirm
```

## related

- [file-uploads.md](../file-uploads.md) — full upload model
- [verify.md](./verify.md) — offline content checks + `--check`
- [edit.md](./edit.md) — interactive source / accept
- [portable.md](../portable.md) — `$GFORM_HOME` layout
