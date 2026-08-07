# Platforms

Cross-platform **user** notes: where data lives, what stays the same across OS, and what is host-specific.

Related: [portable](./portable.md) · [browsers](./browsers.md) · [doctor](./doctor.md) · [install](./install.md)

Maintainer implementation plan (not published): `maintainer/phases/platform.md` · systems map `maintainer/systems/core/paths.md`.

## Parity goal

| Must stay the same | May differ by host |
|---|---|
| CLI verbs, aliases, flags, exit semantics | Absolute paths in logs / links |
| Form YAML schema and merge precedence | Default folder when env is unset |
| Run/batch manifests, reason codes, history | Which browsers are discovered |
| JSON shapes (`-j`) | Headed GUI availability |
| Soft vs hard wall behavior | OS install steps for browsers |

Same YAML + auth + network should behave the same on Linux, macOS, Windows, and WSL unless the host honestly cannot (no display, WSL→Windows `.exe`, Google rejecting a browser brand).

## Data home (no `GFORM_HOME` yet)

**Owner:** core (`getGformHome`). The CLI does not invent a separate home.

**Resolution (shipped):**

1. `GFORM_HOME` if set  
2. else `$XDG_DATA_HOME/gform` if set  
3. else `~/.local/share/gform`

That fallback is the **XDG-shaped** default on every platform today — including macOS and Windows. Native macOS / Windows folders are **planned** (see maintainer phase); until then, set `GFORM_HOME` if you want an idiomatic location.

| Host | What you get today without env |
|---|---|
| Linux / WSL | `~/.local/share/gform` (WSL uses the **Linux** home, not `/mnt/c/Users/…`) |
| macOS / Windows | same XDG-shaped path under the user home |

```bash
export GFORM_HOME=/custom/gform          # Unix / WSL
setx GFORM_HOME "D:\data\gform"          # Windows (new shells)
```

Layout under the home: [portable](./portable.md).

## Host-specific (already handled)

- **Browsers / WSL** — Linux Chrome preferred; Windows `.exe` under `/mnt/c` often **found** but not CDP-ready — [browsers](./browsers.md)  
- **Headed runs** — need a real display; otherwise warn / fall back to headless  
- **Doctor** — reports home writable + browser readiness — [doctor](./doctor.md)

## Quick verify

```bash
gform doctor
gform br list
export GFORM_HOME="$PWD/.gform-home"   # pin for scripts / CI
gform verify <form>
```

Only absolute paths in the output should look local to that host — commands and outcomes stay the same.
