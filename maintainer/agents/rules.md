# Engineering rules

## TypeScript / ESM

- `"type": "module"`; use `.js` extensions in relative imports (NodeNext).
- Prefer explicit types at SDK boundaries; infer inside functions when obvious.
- No `any` at exported surfaces.

## Layout

- Shared `type` / `interface` that cross files → `packages/core/src/types/<domain>/`.
- Do not re-export those types from logic files — import from `types/` (or root barrel at package boundary).
- Shared constants → `packages/core/src/shared/constants/`.
- Op entry → `src/<op>/run.ts` (target); avoid growing `engine/` further for new ops.

## Output contract

- Human logs: CLI only (after emit migration).
- Machine: one JSON envelope per invocation when `--json`.
- Soft walls: assist / tip; hard walls: clear reason + persisted run state.

## Errors

- Domain errors: `GformError` hierarchy in core.
- Do not swallow hard walls; do not bypass captcha.

## Non-interactive

- No prompts when stdin is not a TTY (or `--no-assist` / CI).
- `auth login` and soft-wall assist require a human host.

## Commits

- Conventional, focused commits. No push unless asked.
- Do not commit secrets, `storage-state.json`, or `.env`.
