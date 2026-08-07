# Platforms

Cross-platform contract for **gform**: same commands, same reason codes, same artifact shape — host-specific only where the OS forces it (paths, browsers, display).

Related: [portable](./portable.md) · [browsers](./browsers.md) · [doctor](./doctor.md) · [install](./install.md) · [limitations](./limitations.md)

## Parity goal

| Must stay the same | May differ by host |
|---|---|
| CLI verbs, aliases, flags, exit semantics | Absolute paths printed in logs / OSC-8 links |
| Form YAML schema and merge precedence | Default data-home location when env is unset |
| Run/batch manifests, reason codes, history rows | Which browser binaries are discovered |
| JSON shapes (`-j`) | Headed GUI availability (WSLg, DISPLAY, …) |
| Soft vs hard wall behavior | OS package install steps (`browsers setup`) |

If a run succeeds on Linux and fails on macOS/Windows with the **same** YAML, auth posture, and network, treat it as a platform bug unless the failure is an honest host limit (no display, Windows `.exe` from WSL, Google rejecting a browser brand).

---

## Data home (no `GFORM_HOME` yet)

**Owner:** `@zamdevio/gform-core` — `getGformHome()` in `packages/core/src/paths/home.ts`.  
The CLI does not invent a separate home; it calls core.

### Resolution order (shipped)

1. **`GFORM_HOME`** — if set and non-empty → that absolute path  
2. **`XDG_DATA_HOME/gform`** — if `XDG_DATA_HOME` is set  
3. **Fallback** — `~/.local/share/gform` via Node `os.homedir()`

That fallback is the **Linux / XDG-style** default on every platform today — including macOS and Windows — until native defaults land (see below).

### Fresh install by host

| Host | Env unset today (shipped) | Target default (parity plan) |
|---|---|---|
| **Linux** | `~/.local/share/gform` | same (XDG) |
| **WSL** | Linux home: `~/.local/share/gform` (distro user) | same — stay in the **Linux** home, not `/mnt/c/Users/…` |
| **macOS** | `~/.local/share/gform` | `~/Library/Application Support/gform` |
| **Windows** | `%USERPROFILE%\.local\share\gform` | `%LOCALAPPDATA%\gform` (e.g. `C:\Users\<you>\AppData\Local\gform`) |

**Always override when you care about location:**

```bash
export GFORM_HOME=/custom/gform          # Unix / WSL
setx GFORM_HOME "D:\data\gform"          # Windows (new shells)
```

Or set `XDG_DATA_HOME` on Unix-like hosts → data lands in `$XDG_DATA_HOME/gform`.

### What must not change when the default directory moves

- Relative layout under the home (`forms/`, `artifacts/`, `auth/`, …) — see [portable](./portable.md)
- Artifact id format, `history.jsonl` semantics, auth profile layout
- Form lookup order (`--forms-dir` → `GFORM_FORMS_DIR` → `./forms/` → `$GFORM_HOME/forms/`)
- Doctor’s “home writable” check — still probes whatever `getGformHome()` returns

When native defaults ship, document any one-time migration tip here (copy or symlink old `~/.local/share/gform` → new path). Until then, macOS/Windows users who dislike the XDG-shaped folder should set `GFORM_HOME` explicitly.

---

## Host detection

Core classifies the machine as `windows` · `macos` · `linux` · `wsl` (`detectHost()`).

Used for:

- Browser discovery paths and “ready vs found” status  
- Auth / headed launch tips  
- Doctor warnings (e.g. WSL sees Windows `.exe` but no Linux Chrome)

It does **not** change form fill logic or submit classification.

---

## Browsers and display

| Topic | Expectation |
|---|---|
| **Playwright Chromium** | Install via `pnpm exec playwright install chromium` — works on supported Node hosts |
| **Google sign-in** | Prefer system **Chrome** (`gform auth create` / `browsers default`) — Chromium-for-Testing is often rejected |
| **WSL** | Prefer **Linux** Chrome inside the distro. Windows browsers under `/mnt/c/…` may show as **found** but are usually **not** CDP-controllable |
| **Headed runs** | Need a real display (WSLg, macOS GUI, Windows desktop, Linux `DISPLAY`/Wayland). Otherwise gform warns and may fall back to headless |
| **`browsers setup`** | Host-aware plans (e.g. Linux/WSL `.deb` for Chrome) — output text differs; readiness goal is the same |

Details: [browsers](./browsers.md) · [auth](./auth.md).

---

## Output and tooling parity

| Surface | Contract |
|---|---|
| **Human logs** | Same channels (`info` / `warn` / `error` / `notice`); path strings are host-native |
| **Live worker panel** | Same on TTY; disabled with `--no-live` / non-TTY — identical rules everywhere |
| **JSON (`-j`)** | Machine envelope unchanged across OS |
| **Screenshots / traces** | Same relative paths under the artifact dir |
| **Line endings in YAML you edit** | Prefer LF in library YAML; core parsers tolerate normal Node reads |
| **Path separators in config** | Use forward slashes in portable examples; Windows accepts them in most Node APIs — prefer `GFORM_HOME` + relative form names over hard-coded drive letters in docs and shared YAML |

Illustrative success lines stay generic:

```text
✓ <form> → <GFORM_HOME>/forms/<form>.yaml · in sync with live form
```

---

## Checklist for contributors

When you touch paths, browsers, doctor, or launch:

1. **Core owns defaults** — do not fork path logic in the CLI  
2. **Env wins** — `GFORM_HOME` / `XDG_DATA_HOME` always beat OS defaults  
3. **WSL data stays Linux-side** — do not silently write library/artifacts into the Windows profile  
4. **Same reasons** — do not invent OS-specific reason codes for the same failure class  
5. **Doctor tells the truth** — ready vs found vs missing must match launch reality  
6. **Docs** — update this page + [portable](./portable.md) when default homes change  
7. **Tests** — prefer env-injected `GFORM_HOME` temp dirs (already the pattern in core tests) over assuming `~/.local/share`

---

## Known gaps (honest)

| Gap | Status |
|---|---|
| macOS / Windows **native** default data homes | Not shipped — XDG-shaped fallback only |
| Automatic migration from `~/.local/share/gform` → native dirs | Not shipped |
| Full CI OS matrix for path + browser smoke | Planned (see maintainer `phases/ci.md`) |
| Headed GUI on every WSL setup | Host-dependent — document + doctor, don’t fake success |

Platform work that is already strong: WSL host detection, browser discovery labels, Chrome-for-WSL setup tips, headed fallback warnings.

---

## Quick verify on a new machine

```bash
# no GFORM_HOME required
gform doctor
gform doctor --browser
gform br list

# pin home for reproducible scripts / CI
export GFORM_HOME="$PWD/.gform-home"
gform init '<url>' -n <form>
gform verify <form>
```

Same commands on Linux, macOS, Windows, and WSL — only the absolute paths in the output should look local to that host.
