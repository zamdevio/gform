# CLI help appendix

Shipped. Source: `packages/cli/src/shared/help/command.ts` (+ `shared/help.ts` colorize).

Every meaningful command’s `--help` / `gform help <cmd>` appends:

| Section | Content |
|---------|---------|
| **Workflows:** | Optional job → invocation sketches |
| **Examples:** | Full `gform …` lines — cyan binary, **white** subcommand/args, dim flags |
| **Related:** | Sibling commands (green · separators) |
| **Notes:** | Short caveats |
| **Documentation:** | `{DOCS_SITE_ORIGIN}/commands/<slug>` (`@zamdevio/gform-core` → `shared/constants/docs.ts`; CLI re-exports) |

Keys are Commander invocation paths (`run`, `run list`, `auth create`). Missing key → no appendix.

`formatHelp` always ends with a trailing newline so `-h` does not glue the shell prompt onto the last line (root help already had one from Commander; appendix Docs used to strip it).

Site pages under `docs/commands/` + VitePress sidebar are a later docs pass — help URLs are ready now.
