# Phase: core runtime-agnostic refactor

> **Do not execute as one PR.** Follow waves in order. Each wave ends green (`typecheck` + existing smoke) before the next. Prefer subagent-driven or executing-plans once a wave starts.

**Goal:** Make `@zamdevio/gform-core` runtime-agnostic — shared `CoreContext` + adapters, `RunEmitter` log pipe, JSON envelope at the host, Node adapters only via `@zamdevio/gform-core/runtime/node`.

**Architecture:** Ports in `types/runtime`; impls under `src/runtime/node` published as a subpath; ops become `runXxx(ctx, opts, host?)` returning `{ payload, issues }`; CLI builds context, subscribes to emit, shapes `--json`.

**Stack:** TypeScript, pnpm workspaces, Playwright (engine), Commander (CLI host), Vitest/knip/madge (health).

**Maps:** [`systems/core/README.md`](../systems/core/README.md)

---

## Global constraints

- Root barrel **never** re-exports runtime adapter factories.
- No `console.*` / no direct `process.*` / no direct `node:fs` in core domain after Wave E (adapters only).
- Shared types → `src/types/<domain>/`; constants → `src/shared/constants/`.
- **No type/constant re-export shims in logic files.** Impl modules `import type` / `import` and use; public surface is root barrel + `types/*` / `shared/*` barrels. Local-only consts stay next to the impl. Delete empty re-export files (`config/types.ts`-style).
- Runtime-agnostic = **Linux / macOS / Windows** (WSL counts as Linux) + CI matrix — see [`ci.md`](ci.md).
- User docs stay lowercase under `docs/`; no `maintainer/` links in VitePress prose.
- Do not bypass CAPTCHA; soft-wall assist stays a host/system capability.

---

## Wave 0 — Scaffolding (docs + agent truth) ✅ / in progress

Groundwork that does **not** change engine behavior.

- [x] Lowercase `docs/*` filenames; update README + VitePress sidebar/nav
- [x] Scrub `eg-docs` / expgov fingerprints from `apps/docs`
- [x] `maintainer/systems/core/*` subsystem sheets
- [x] This `refactor.md` plan
- [x] `maintainer/agents/*` + `.cursor/rules/gform.mdc` (gform-adapted)
- [x] `maintainer/systems/README.md` hub linking core/cli/health
- [x] Update `active-phase.md` to point at this plan as the long arc

**Done when:** Docs site builds; agents know the target purity rules.

---

## Wave A — Health gates + path conventions (no behavior change)

Bring tooling and folder rules **before** moving logic.

1. [x] Add root `vitest.config.ts` + `packages/core` vitest; script `pnpm test` (smoke placeholder ok).
2. [x] Add `knip.json` + `pnpm knip` (start loose; tighten later).
3. [x] Add `scripts/madge/run.mjs` + `madge:circular|orphans|leaves` (no `--ts-config` on TS 7).
4. [x] Document gates in `maintainer/systems/health.md`.
5. [x] Create empty skeletons (barrels only):
   - `packages/core/src/types/` (`config`, `run`, `runtime`, `context`, `json`, …)
   - `packages/core/src/shared/constants/`
   - `packages/core/src/shared/run/` (stubs)
6. [x] Commit. **Do not** relocate engine modules yet.

**Done when:** `pnpm typecheck && pnpm test && pnpm knip && pnpm madge:circular` run from root.

---

## Wave B — Types extraction (move-only)

1. [x] Move public interfaces/types from beside impls into `types/<domain>/index.ts`.
2. [x] Update imports; keep runtime behavior identical.
3. [x] Re-export types from root barrel via `types` (or `./types` subpath).
4. [x] Strip logic-file type re-export shims; delete `config/types.ts` (consumers → `types/*` or root).
5. [ ] Move magic strings / default labels into `shared/constants/` (stub exists; fill as Wave C / labels touch).
6. [x] Commit types move (`6f25462`); shim cleanup follows uncommitted for review.

**Done when:** No exported `type`/`interface` living next to impl files that other packages import. ✅

**Follow-on (own phases / systems maps):**
- Engine subdirs → [`systems/core/engine.md`](../systems/core/engine.md) (done)
- CLI logger + quiet/json flags → [`systems/cli/emit.md`](../systems/cli/emit.md) (done; JSON envelopes = Wave D)
- Command/flag aliases → [`systems/cli/aliases.md`](../systems/cli/aliases.md) (done)
- `version --check/--reset` + `$GFORM_HOME/state/` → [`version.md`](version.md)
- GitHub Actions OS matrix → [`ci.md`](ci.md)

---

## Wave C — `RunEmitter` + strip `console.*` from core

1. [x] Define `RunEvent` / `RunEmitter` in `types/shared/run/`.
2. [x] Implement `emitRunEvent` / `noopRunEmitter` / `emitRunMessage` in `shared/run/`.
3. [x] Core `utils/logger` is emit-bridge only (`setHostEmit`); no chalk/console. (Thread `host.emit` into op signatures later if needed.)
4. [x] Move chalk/console logger **to CLI** (`packages/cli/src/shared/logger`).
5. [x] CLI: `createCliRunEmitter` → maps events to human logger; `preAction` installs host emit.
6. [x] Keep `setLogSink` for `run.log` mirror from the bridge.
7. [x] Maintainer: `systems/cli/README.md` + `emit.md` + `listing.md` (no top-level `cli.md`).

**Done when:** `rg 'console\\.' packages/core/src` is empty; CLI output still looks the same; `systems/cli/emit.md` exists. ✅ (working tree — review before commit)

---

## Wave D — JSON envelope at the host

1. Add `types/json/envelope` + `buildCliJsonEnvelope` / `stringifyEnvelope` in core **shared** (pure).
2. Add CLI `--json` on ops that need machine output (`run list`, `inspect`, `verify`, …) — start with list/inspect.
3. Human mode: emitter on; JSON mode: `noopRunEmitter` + single stdout envelope.
4. Document in `docs/cli/json.md` (create when first flag ships).
5. **Maintainer maps:** add `systems/cli/json.md` (envelope contract + which commands support `--json`). Optional later: `systems/cli/commands.md` if the command→core table outgrows `cli/README.md`.

**Done when:** At least two commands support `--json` with a stable envelope shape; `systems/cli/json.md` exists.

---

## Wave E — Runtime ports + Node adapters (subpath)

> **Companion (paths):** Native data-home defaults — [`platform.md`](platform.md) **P0–P1** — land **before or with** Wave F §1 (`paths/home.ts`). Do not wait for full adapters to fix macOS/Windows defaults; env still wins. Defer platform **P3** (CI path smoke) to [`ci.md`](ci.md).

1. Define capability ports: `fs`, `path`, `system` (cwd, env get, isTty, waitForEnter, onSignal), optional `network`/`crypto` as needed.
2. Implement `createNodeRuntimeAdapters()` under `src/runtime/node/` (only place allowed to import `node:*` / `process`).
3. Publish `package.json` exports `./runtime/node` → `runtime/exports/node.ts`.
4. Root `index.ts` must **not** export adapter factories (add knip/madge or a small purity grep CI later).
5. `createCoreContext({ adapters, env, paths, config, run? })` — **no default adapters**.
6. CLI: `import { createNodeRuntimeAdapters } from '@zamdevio/gform-core/runtime/node'` and pass into context.

**Done when:** New code paths use adapters; old direct IO still may exist temporarily behind a flag or dual path — prefer finishing Wave F quickly after.

---

## Wave F — Migrate IO call sites onto adapters

Ordered by blast radius (smallest first):

1. `paths/home.ts` → read env/home via `adapters.system` / pre-resolved `paths`  
   *(Prerequisite behavior: native OS defaults already from [`platform.md`](platform.md) P1 — this step only swaps impure `process.env`/`homedir` for adapters.)*
2. `config/load.ts` form lookup FS
3. `artifacts.ts` / `history.ts`
4. `library.ts` / `init.ts` writes
5. `browser.ts` auth path + signals + stdin → `system` port
6. `human.ts` / walls assist → `system.isTty` + `system.waitForEnter`
7. `inspect.ts` hashing → `adapters` crypto or pure `crypto` subtle if acceptable; else system port
8. Delete dead direct `node:*` imports from non-`runtime/` trees
9. Gate: `rg \"from 'node:|process\\.\" packages/core/src` only matches `runtime/**`

**Done when:** Purity grep passes; CLI smoke (`init`, `verify`, `run --policy demo` dry) works.

---

## Wave G — Op layout `runXxx`

1. For each domain, create `src/<op>/run.ts` + barrel:
   - `run` (form batch), `inspect`, `init`, `library` (or split add/rename/verify/delete/clean), `auth` login hook stays CLI-heavy
2. Signature: `runXxx(ctx, opts, host?) → Promise<{ payload, issues }>` (or sync where possible)
3. Thin CLI commands: resolve ctx → call runXxx → render / envelope
4. Deprecate fat functions on root gradually; keep re-exports until CLI migrated
5. Update `systems/core/engine.md` + `library.md` paths

**Done when:** CLI commands do not import deep `engine/*.ts` files — only op barrels + runtime subpath.

---

## Wave H — Package exports + docs polish

1. Mirror a clean `exports` map (`./types`, `./runtime/node`, optional `./shared`)
2. Root package `gform/core` re-export stays compatible or documents break
3. User docs: architecture + SDK pages for context/adapters
4. Shipped receipt under `maintainer/shipped/core/`
5. Mark this phase complete in `active-phase.md`

**Done when:** Public SDK story matches agents/architecture; publish dry-run sanity ok.

---

## Wave I — Export governance + first public release

Fits **after** Waves E–H: adapters exist, `exports` map is real, core/CLI are clean enough to publish. `zamdevio/gform` is public but empty today — do **not** install expgov mid-form/parser work.

### Why here (not earlier)

- [`@expgov/cli`](https://expgov.pages.dev) governs barrels / tiers / `package.json` `exports` parity — valuable once `./runtime/node` (and friends) exist and the root barrel must **not** leak adapters.
- Before adapters + clean `exports`, expgov mostly inventories a single `"."` surface and fights churn from Wave B–G moves.
- First GitHub push / npm publish of `@zamdevio/gform-core` + `gform` is the natural CI gate moment.

### Work

1. `pnpm add -D @expgov/cli` at repo root; `expgov init` → `expgov.config.ts` (tiers for public / internal / runtime-only).
2. Point inventory at `packages/core` (and later root `gform` bin package if needed).
3. Scripts: `pnpm expgov:validate` (or `pnpm exec expgov validate`); wire into CI after [`ci.md`](ci.md) lands.
4. Rules: root barrel never exports adapter factories; runtime subpath is its own tier; knip + expgov agree.
5. First public release checklist (separate from form parser):
   - Push `zamdevio/gform` (README, LICENSE, CI green)
   - `npm publish` dry-run for `@zamdevio/gform-core` + CLI package
   - Docs site already on `thegform.pages.dev`
6. Shipped receipt: expgov + first publish under `maintainer/shipped/`

**Done when:** `expgov validate` green in CI; first tagged release can ship without accidental public surface; empty GH repo is no longer empty.

**Not this wave:** Rewriting barrels automatically (expgov is governance, not a generator). Form parse / fill ([`parse.md`](../shipped/core/parse.md)) is shipped.

---

## Out of scope (later / other phases)

- Web/edge runtime adapters (Node-first)
- Full vitest coverage of every op
- Publishing `@zamdevio/gform-core` to npm **before** Wave I (hold until exports + expgov gate)
- `profiles/` runtime feature
- Terminal protocol extras from peers
- Installing `@expgov/cli` during active product waves (defer to Wave I); form parse is already shipped

---

## Execution tips

- One wave per PR (or per commit series) — never mix Wave E adapters with Wave G op renames unless necessary.
- After each wave: `pnpm typecheck && pnpm test && pnpm build && pnpm gform -- --help`
- If stuck, stop and update this file’s checkboxes + notes — do not “finish” by leaving dual IO forever.
