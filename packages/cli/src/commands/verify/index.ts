import type { Command } from "commander";
import {
  verifyForm,
  loadFormConfig,
  resolveFormPath,
  inspectFormUrl,
  buildCheckSyncResult,
  writeCheckSyncResult,
  ConfigError,
} from "@zamdevio/gform-core";
import type { CheckSyncChange } from "@zamdevio/gform-core";
import { linkPath } from "../../shared/link/index.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { lookupFromOpts } from "../../shared/helpers.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { resolveCliInspectAuth } from "../../shared/auth-opts.js";
import { confirmDestructive } from "../../shared/confirm.js";

function formatChange(c: CheckSyncChange): string {
  if (c.kind === "accept") {
    const from = c.from.length ? c.from.join(",") : "—";
    return `accept "${c.question}" · [${from}] → [${c.to.join(",")}]`;
  }
  if (c.kind === "maxBytes") {
    return `maxBytes "${c.question}" · ${c.from ?? "—"} → ${c.to} (per file)`;
  }
  if (c.kind === "maxFiles") {
    return `maxFiles "${c.question}" · ${c.from ?? "—"} → ${c.to}`;
  }
  if (c.kind === "add-step") {
    return `add step · ${c.step.action} "${c.question}"`;
  }
  return `orphan · ${c.action} "${c.question}" (left in YAML — review)`;
}

export function registerVerifyCommand(program: Command): void {
  program
    .command("verify")
    .description("Verify form YAML(s) via the same lookup layer as run")
    .argument("[target]", "Form name/path (omit = verify global library)")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .option(
      "--check",
      "Re-inspect the live form and propose safe YAML updates (accept + new stubs)",
      false,
    )
    .option("--yes", "Apply --check updates without confirm", false)
    .option(
      "--auth",
      "With --check: fetch with saved Google session (file-upload forms)",
      false,
    )
    .option("--profile <name>", "With --check: auth profile (implies --auth)")
    .action(
      async (
        target: string | undefined,
        opts: {
          formsDir?: string;
          check: boolean;
          yes: boolean;
          auth: boolean;
          profile?: string;
        },
      ) => {
        const timer = attachWallTimer();
        try {
          if ((opts.auth || opts.profile?.trim()) && !opts.check) {
            throw new ConfigError(
              "verify --auth / --profile only work with --check (offline verify never downloads).\n" +
                "  Tip: gform verify <form> --check --auth\n" +
                "  Or run with auth: gform run <form> --auth",
            );
          }
          if (opts.yes && !opts.check) {
            throw new ConfigError(
              "verify --yes only applies with --check (nothing to confirm on offline verify).",
            );
          }

          if (opts.check) {
            await runVerifyCheck(target, opts, timer.elapsedMs.bind(timer));
            return;
          }

          const results = await verifyForm(target, lookupFromOpts(opts));
          if (!results.length) {
            logger.warn("Nothing to verify.");
            listing.footer("verify", "ok", timer.elapsedMs());
            return;
          }
          let failed = 0;
          let sawAcceptFail = false;
          let sawEmptyAccept = false;
          for (const row of results) {
            if (row.ok) {
              logger.success(`${row.name} → ${linkPath(row.path)}`);
              for (const c of row.content ?? []) {
                if (c.ok) {
                  logger.notice(`  content · ${c.question} · ok`);
                }
              }
              const cfg = loadFormConfig(row.path, lookupFromOpts(opts));
              if (
                cfg.steps.some(
                  (s) =>
                    s.action === "file" && (!s.accept || s.accept.length === 0),
                )
              ) {
                sawEmptyAccept = true;
              }
            } else {
              failed += 1;
              logger.err(`${row.name}: ${row.error}`);
              for (const c of row.content ?? []) {
                if (!c.ok) {
                  logger.err(`  content · ${c.question}: ${c.error}`);
                  if (/∉ accept|mime/i.test(c.error ?? "")) {
                    sawAcceptFail = true;
                  }
                }
              }
            }
          }
          if (sawAcceptFail) {
            logger.tip(
              "Accept drift — sync from the live form (widen-only): gform verify <form> --check -A",
            );
          } else if (sawEmptyAccept) {
            logger.tip(
              "File accept empty in YAML — optional sync: gform verify <form> --check -A",
            );
          }
          if (failed) process.exitCode = 1;
          listing.footer("verify", failed ? "fail" : "ok", timer.elapsedMs());
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          logger.err(msg);
          process.exitCode = 1;
          listing.footer("verify", "fail", timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );
}

async function runVerifyCheck(
  target: string | undefined,
  opts: {
    formsDir?: string;
    yes: boolean;
    auth: boolean;
    profile?: string;
  },
  elapsedMs: () => number,
): Promise<void> {
  if (!target?.trim()) {
    throw new ConfigError(
      "verify --check needs a form name or path (library-wide check is offline only).",
    );
  }

  const lookup = lookupFromOpts(opts);
  const path = resolveFormPath(target, lookup);
  const config = loadFormConfig(path, lookup);

  // Offline schema/content verify first
  const offline = await verifyForm(target, lookup);
  const offlineRow = offline[0];
  if (offlineRow && !offlineRow.ok) {
    throw new ConfigError(
      `Form fails offline verify — fix schema/content before --check:\n  ${offlineRow.error ?? "unknown"}`,
    );
  }

  const auth = await resolveCliInspectAuth({
    auth: opts.auth,
    profile: opts.profile,
  });

  logger.notice(`verify --check · inspecting ${config.url}…`);
  const inspection = await inspectFormUrl(config.url, {
    auth: auth?.auth,
    authProfile: auth?.authProfile,
    storagePath: auth?.storagePath,
  });

  const result = buildCheckSyncResult({ path, config, inspection });
  const { diff } = result;

  if (!diff.changes.length) {
    logger.success(`${config.name} → ${linkPath(path)} · in sync with live form`);
    listing.footer("verify", "ok", elapsedMs());
    return;
  }

  for (const c of diff.changes) {
    if (c.kind === "orphan-step") {
      logger.warn(`  ${formatChange(c)}`);
    } else {
      logger.notice(`  ${formatChange(c)}`);
    }
  }

  if (!diff.hasWrites) {
    logger.notice(
      "No YAML writes proposed (orphan warnings only). Review removed/renamed questions by hand.",
    );
    listing.footer("verify", "ok", elapsedMs());
    return;
  }

  const ok = await confirmDestructive({
    message: `Apply ${diff.changes.filter((c) => c.kind !== "orphan-step").length} update(s) to ${path}?`,
    yes: opts.yes,
  });
  if (!ok) {
    logger.warn("Aborted — pass --yes to apply non-interactively.");
    process.exitCode = 1;
    listing.footer("verify", "fail", elapsedMs());
    return;
  }

  writeCheckSyncResult(result);
  logger.success(`Updated ${linkPath(path)}`);
  listing.footer("verify", "ok", elapsedMs());
}
