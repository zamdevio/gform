# show

Print the resolved form config the engine would run — options, unique, pools, and steps. No network (`inspect`), no execute (`run`). Artifact browse stays on [`run show`](./run.md).

## basic usage

```bash
gform show contact
gform show ./forms/contact.yaml
gform show                 # TTY: pick from resolvable forms
gform sh contact           # alias
gform show contact -j      # JSON (+ global -j)
```

On a TTY, omitting the form opens a picker over the same search path as `gform list`. Non-interactive shells must pass the name or path.

## related

- [list](./list.md) · [inspect](./inspect.md) · [edit](./edit.md) · [run](./run.md) · [schema](../schema.md)
