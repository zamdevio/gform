# Phase: environment-aware browser capability + guidance

> **Draft — not executing as one PR.** Scope from [`active-phase.md`](active-phase.md) only. Each wave ends green (`pnpm typecheck` + existing smoke) before the next.

**Goal:** Make the CLI *browser-aware*: it runs natively wherever the installed deps and current display allow, and everywhere else it fails with a **useful remedy** instead of a bare error. Pland: probe the environment, decide per action whether we can run, and tell the user exactly why not and what to do. Also make the support story explicit — some devices cannot be fully supported natively given the deps we ship.

**Why (grounding):** For gform the browser is **optional**, not core. It is only used for:
- **auth** — Google sign-in needs a **headed** browser (profile created/viewed interactively),
- **soft-wall / file assist** — a **headed** browser + operator to step past a soft wall or pick a file,
- ordinary **headless runs** — need *any* engine, work fine without a display or GUI.

Cloudflare blocks are not a factor here (unlike a fully-browser-driven site): the browser renderer is never forced through an anti-bot wall for a normal batch. So this phase is about **honest capability + clarity**, not about chasing a smaller engine or defeating CAPTCHAs.

**Stack:** TypeScript, pnpm workspaces, Playwright (engine), Commander (CLI host), Vitest/knip/madge (health).

**Maps:** core engine [`systems/core/README.md`](../systems/core/README.md) · browser subsystem source `packages/core/src/system/browsers/` (`discover.ts`, `setup.ts`, `targets.ts`) · launch path `packages/core/src/engine/browser/launch.ts` · reasons `packages/core/src/shared/constants/reasons.ts` · `gform doctor` in `packages/cli/src/commands/doctor/`.

---

## Global constraints

- **Browser stays optional.** No bundled browser, no runtime download on every action; `gform browsers setup` remains the explicit install path.
- Do not attempt to bypass a CAPTCHA or Cloudflare wall; headed assist stays a host/operator capability.
- User docs stay lowercase under `docs/`; no `maintainer/` links in VitePress prose.
- **No new tiny-renderer dependency** (`jsdom`, `happy-dom`, etc.) — those are not real browsers and cannot run a real Google Form.
- A "can't run here" result must be a **human remedy**, not a stack trace. If we cannot say the same in line, that is a bug in this phase.

---

## Wave 0 — Capability model + probe (`probeEnvironment()`)

Groundwork — no behavior change yet.

- Define `EnvironmentProbe` type: `platform` (linux/darwin/win/android-termux/proot/ios-ish/container/ci-headless), `display` (`DISPLAY`/`WAYLAND_DISPLAY`, X reachable, can start headed), `browsers` (reuse `discover.ts` engines + channels), `launchFeasibility` (sandbox/namespace, `--no-sandbox`, GPU/OpenGL absence, `chromium --disable-setuid-sandbox` needs), `headlessAble`, `networkRegistry` (can reach npm registry / google), `resources` (RAM / capacity signal for constrained devices).
- Keep the probe **pure + fast** (no side effects such as installing engines); fold existing `discover.ts` + `launch.ts` fallback logic into one decision source.

**Done when:** `probeEnvironment()` returns a stable, typed manifest on every supported platform; unit-tested with fixture envs.

## Wave 1 — Action → capability → outcome table

- Map each browser-touching action to its needs and its fallback:
  - `auth create/view` → headed + display; missing display → remedy: "run on a host with a GUI, or `gform browsers` + set a display via `Xvfb`/`xvfb-run`".
  - `run` headless (default policy) → any engine, headless-able; none installed → reuse `setup.ts` install guidance (`npx playwright install chromium` or `gform browsers setup`).
  - soft-wall / `--ask` for files → headed + operator; no display → remedy pointing at `--headed` on a display-capable host.
- Encode outcomes as structured reasons (extend `reasons.ts`) so renders and `--json` agree on *why*.

**Done when:** every browser error path resolves to either "ran natively" or "here is the exact fix", covered by tests.

## Wave 2 — Surface in `gform doctor`

- Add a `Capabilities` section to `gform doctor` rendering the probe: platform, display, discovered browsers, headless-able, constrained-device flag, and a per-action verdict (`auth` / `headless run` / `file assist`).
- One command → user sees in one screen whether and how they can run on this machine.

**Done when:** `gform doctor` shows capabilities and per-action verdicts and matches fixtures.

## Wave 3 — Support matrix + constrained-device guidance (this is the "can't fully support" proof)

- Document a **native vs limited matrix** in user docs:
  - ✅ fully native: desktop Linux/macOS/Windows with a display + installed engine;
  - ⚠️ native but headless-only: CI / servers (ordinary runs fine; auth & file assist need a display or a remote/attached headed browser);
  - ❌ not natively supported: **Termux/Android** (heavy Chromium borderline/unreliable) and **ISH/iOS** (no exhaustible renderer from a Linux userspace). State plainly *per deps*, no false promises.
- For the ❌ row, ship the **remedy** the CLI prints: do the headed bit (auth / file assist) on a capable device, then run ordinary batches headless anywhere with a real engine — there is no tiny engine we ship.

**Done when:** docs publish the matrix; a constrained-device fixture makes `gform doctor` render the honest "not natively supported" verdict + remedy.

---

## Non-goals / out of scope (v1)

- Bundling or auto-downloading a browser engine.
- Any tiny-renderer engine or headless-Renderer attempt (in particular not on iOS).
- CAPTCHA / Cloudflare bypass, stealth fingerprint armor.
- Remote/attached-browser (CDP) orchestration — revisit only if a real headed/assist use case demands it (none today; auth needs a display, ordinary runs are headless).

## Maintainer links

| Doc | Role |
|-----|------|
| [`active-phase.md`](active-phase.md) | Sequencing — this phase drafted, not ahead of shipped work |
| [`../systems/core/README.md`](../systems/core/README.md) | Engine maps |