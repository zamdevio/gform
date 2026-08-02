import type { Command } from "commander";
import { verifyForm } from "@zamdevio/gform-core";
import { linkPath } from "../../shared/link/index.js";
import { logger } from "../../shared/logger/index.js";
import { lookupFromOpts } from "../../shared/helpers.js";

export function registerVerifyCommand(program: Command): void {
  program
    .command("verify")
    .description("Verify form YAML(s) via the same lookup layer as run")
    .argument("[target]", "Form name/path (omit = verify global library)")
    .option("--forms-dir <dir>", "Override forms lookup root")
    .action((target: string | undefined, opts: { formsDir?: string }) => {
      const results = verifyForm(target, lookupFromOpts(opts));
      if (!results.length) {
        logger.warn("Nothing to verify.");
        return;
      }
      let failed = 0;
      for (const row of results) {
        if (row.ok) logger.success(`${row.name} → ${linkPath(row.path)}`);
        else {
          failed += 1;
          logger.err(`${row.name}: ${row.error}`);
        }
      }
      if (failed) process.exitCode = 1;
    });
}
