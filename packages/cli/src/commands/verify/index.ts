import type { Command } from "commander";
import { verifyForm } from "@zamdevio/gform-core";
import { linkPath } from "../../shared/link/index.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { lookupFromOpts } from "../../shared/helpers.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerVerifyCommand(program: Command): void {
  program
    .command("verify")
    .description("Verify form YAML(s) via the same lookup layer as run")
    .argument("[target]", "Form name/path (omit = verify global library)")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .action(async (target: string | undefined, opts: { formsDir?: string }) => {
      const timer = attachWallTimer();
      try {
        const results = await verifyForm(target, lookupFromOpts(opts));
        if (!results.length) {
          logger.warn("Nothing to verify.");
          listing.footer("verify", "ok", timer.elapsedMs());
          return;
        }
        let failed = 0;
        for (const row of results) {
          if (row.ok) {
            logger.success(`${row.name} → ${linkPath(row.path)}`);
            for (const c of row.content ?? []) {
              if (c.ok) {
                logger.notice(`  content · ${c.question} · ok`);
              }
            }
          } else {
            failed += 1;
            logger.err(`${row.name}: ${row.error}`);
            for (const c of row.content ?? []) {
              if (!c.ok) {
                logger.err(`  content · ${c.question}: ${c.error}`);
              }
            }
          }
        }
        if (failed) process.exitCode = 1;
        listing.footer("verify", failed ? "fail" : "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });
}
