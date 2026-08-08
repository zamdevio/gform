import type { Command } from "commander";
import {
  addToFilesLibrary,
  getFilesLibraryEntry,
  getGformHome,
  listFilesLibrary,
  removeFromFilesLibrary,
  FILES_LIBRARY_PREFIX,
} from "@zamdevio/gform-core";
import { confirmDestructive } from "../../shared/confirm.js";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkPath } from "../../shared/link/index.js";
import { logger } from "../../shared/logger/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";
import { attachWallTimer } from "../../shared/timer/index.js";

function formatBytes(n: number): string {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}K`;
  return `${(n / (1024 * 1024)).toFixed(1)}M`;
}

export function registerFilesCommand(program: Command): void {
  const files = program
    .command("files")
    .description(
      `Manage upload files in $GFORM_HOME/files (YAML path: ${FILES_LIBRARY_PREFIX}<name>)`,
    );

  files
    .command("list")
    .alias("ls")
    .description("List files in the library")
    .option("--json", "JSON output", false)
    .action((opts: { json: boolean }) => {
      const timer = attachWallTimer();
      try {
        const run = getCliRunOptions();
        const rows = listFilesLibrary();
        if (opts.json || run.json) {
          const pretty = run.jsonPretty !== false;
          console.log(
            pretty ? JSON.stringify(rows, null, 2) : JSON.stringify(rows),
          );
          return;
        }
        listing.meta({
          library: linkPath(`${getGformHome()}/files`),
          files: String(rows.length),
          prefix: FILES_LIBRARY_PREFIX,
        });
        listing.blank();
        listing.section("Files");
        if (!rows.length) {
          listing.bullet(style.dim("(empty — gform files add ./path/to/<file>)"));
        } else {
          const slice = applyListPolicy(rows, listPolicyFromRun(run));
          for (const row of slice.shown) {
            listing.bullet(
              `${style.bold(row.name)}  ${style.white(formatBytes(row.bytes))} ${style.dim("·")} ${style.accent(`${FILES_LIBRARY_PREFIX}${row.name}`)}`,
            );
            listing.detail(linkPath(row.path));
          }
          listing.moreHidden(slice);
        }
        listing.footer("files list", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });

  files
    .command("add")
    .description("Copy a local file into the files library")
    .argument("<source>", "Path to a local file")
    .option("--as <name>", "Library basename (default: source basename)")
    .option("--force", "Overwrite existing library file", false)
    .action(
      (source: string, opts: { as?: string; force: boolean }) => {
        const timer = attachWallTimer();
        try {
          const entry = addToFilesLibrary({
            source,
            saveAs: opts.as,
            force: opts.force,
          });
          logger.success(
            `Added ${entry.name} → ${linkPath(entry.path)}  (${FILES_LIBRARY_PREFIX}${entry.name})`,
          );
          listing.footer("files add", "ok", timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );

  files
    .command("view")
    .alias("v")
    .description("Show one library file")
    .argument("<name>", "Library filename or files:<name>")
    .option("--json", "JSON output", false)
    .action((name: string, opts: { json: boolean }) => {
      const timer = attachWallTimer();
      try {
        const run = getCliRunOptions();
        const entry = getFilesLibraryEntry(name);
        if (!entry) {
          logger.err(`files library missing: ${name}`);
          process.exitCode = 1;
          listing.footer("files view", "fail", timer.elapsedMs());
          return;
        }
        if (opts.json || run.json) {
          const pretty = run.jsonPretty !== false;
          console.log(
            pretty ? JSON.stringify(entry, null, 2) : JSON.stringify(entry),
          );
          return;
        }
        listing.meta({
          name: entry.name,
          path: linkPath(entry.path),
          bytes: formatBytes(entry.bytes),
          yaml: `${FILES_LIBRARY_PREFIX}${entry.name}`,
        });
        listing.footer("files view", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });

  files
    .command("delete")
    .alias("rm")
    .description("Remove a file from the library")
    .argument("<name>", "Library filename or files:<name>")
    .option("--yes", "Skip confirm (required non-TTY / CI)", false)
    .action(async (name: string, opts: { yes: boolean }) => {
      const timer = attachWallTimer();
      try {
        const entry = getFilesLibraryEntry(name);
        if (!entry) {
          logger.err(`files library missing: ${name}`);
          process.exitCode = 1;
          listing.footer("files delete", "fail", timer.elapsedMs());
          return;
        }
        listing.meta({
          target: entry.name,
          path: linkPath(entry.path),
          bytes: formatBytes(entry.bytes),
        });
        const ok = await confirmDestructive({
          message: `Delete files library ${entry.name}?`,
          yes: opts.yes,
        });
        if (!ok) {
          logger.warn("Aborted.");
          process.exitCode = 1;
          listing.footer("files delete", "fail", timer.elapsedMs());
          return;
        }
        removeFromFilesLibrary(name);
        logger.success(`Deleted ${entry.name}`);
        listing.footer("files delete", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });

  // Parent with no subcommand → rich Commander help (same as auth / browsers / clean).
  files.action(() => {
    files.outputHelp();
  });
}
