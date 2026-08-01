# Engineering rules

## TypeScript / ESM

- `"type": "module"`; use `.js` extensions in relative imports (NodeNext).
- Prefer explicit types at SDK boundaries; infer inside functions when obvious.
- No `any` at exported surfaces.

## Layout

See **[`tree.md`](./tree.md)** (and `.cursor/rules/tree.mdc`).

- Shared `type` / `interface` → `*/src/types/<domain>/`.
- Shared constants → `*/src/shared/constants/`.
- Do not `export type` from logic / command / render files; do not scatter magic strings.
- Major modules: subdirs, small files, `index.ts` barrels.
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
- Destructive confirms (`clean`): TTY → y/N default **N**; non-TTY → require `--yes`.
- `auth create` / `verify` and soft-wall assist require a human host.

## Commits

- Conventional, focused commits. No push unless asked.
- Do not commit secrets, `storage-state.json`, or `.env`.
