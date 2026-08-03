import type { Command } from "commander";
import { join } from "node:path";
import { formsLibraryDir, initFormFromUrl } from "@zamdevio/gform-core";
import { docsCommandUrl } from "../../shared/constants/index.js";
import { linkPath } from "../../shared/link/index.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerInitCommand(program: Command): void {
  program
    .command("init")
    .description("Scaffold a form YAML from a public Google Form URL")
    .argument("<url>", "Google Forms viewform URL")
    .option("--name <name>", "Form name (default: form title)")
    .option("--out <path>", "Write YAML here (default: $GFORM_HOME/forms/<name>.yaml)")
    .option("--cwd", `Also write ./forms/<name>.yaml`, false)
    .option("--force", "Overwrite existing file", false)
    .action(
      async (
        url: string,
        opts: { name?: string; out?: string; cwd: boolean; force: boolean },
      ) => {
        const timer = attachWallTimer();
        try {
          const result = await initFormFromUrl({
            url,
            name: opts.name,
            outPath: opts.out,
            force: opts.force,
          });
          logger.success(`Wrote ${linkPath(result.path)}`);
          logger.info(
            `${result.inspection.questionCount} question(s) · review placeholders before run`,
          );

          if (opts.cwd) {
            const local = await initFormFromUrl({
              url,
              name: result.name,
              outPath: join(process.cwd(), "forms", `${result.name}.yaml`),
              force: opts.force,
            });
            logger.success(`Also wrote ${linkPath(local.path)}`);
          }

          if (!opts.out && !opts.cwd) {
            logger.info(`Library: ${linkPath(formsLibraryDir())}`);
          }

          logger.tip(
            `Fill answers: gform edit ${result.name} --ask  ·  or  gform edit ${result.name} --editor vim|nano|cursor`,
          );
          logger.info(`Edit docs · ${docsCommandUrl("edit")}`);

          listing.footer("init", "ok", timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );
}
