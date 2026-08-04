import type { Command } from "commander";
import { join } from "node:path";
import { formsLibraryDir, initFormFromUrl } from "@zamdevio/gform-core";
import { docsCommandUrl } from "../../shared/constants/index.js";
import { linkPath } from "../../shared/link/index.js";
import { listing } from "../../shared/listing/index.js";
import { logger } from "../../shared/logger/index.js";
import { input } from "../../shared/prompt.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { resolveCliInspectAuth } from "../../shared/auth-opts.js";
import { isPromptCancel } from "../../edit/cancel.js";
import { PickCancelled } from "../../shared/pick/index.js";

export function registerInitCommand(program: Command): void {
  program
    .command("init")
    .description("Scaffold a form YAML from a Google Form URL")
    .argument("[url]", "Google Forms viewform URL (prompted on TTY if omitted)")
    .option("--name <name>", "Form name (default: form title)")
    .option("--out <path>", "Write YAML here (default: $GFORM_HOME/forms/<name>.yaml)")
    .option("--cwd", `Also write ./forms/<name>.yaml`, false)
    .option("--force", "Overwrite existing file", false)
    .option("--auth", "Fetch with saved Google session (needed for file-upload forms)", false)
    .option("--profile <name>", "Auth profile (implies --auth)")
    .action(
      async (
        urlArg: string | undefined,
        opts: {
          name?: string;
          out?: string;
          cwd: boolean;
          force: boolean;
          auth: boolean;
          profile?: string;
        },
      ) => {
        const timer = attachWallTimer();
        try {
          let url = urlArg?.trim();
          if (!url) {
            try {
              url = (
                await input({
                  message: "Google Form URL (viewform)",
                  validate: (v: string) =>
                    v.trim() ? true : "Paste a docs.google.com/forms/…/viewform URL",
                })
              ).trim();
            } catch (error) {
              if (isPromptCancel(error)) {
                throw new PickCancelled("init cancelled");
              }
              throw error;
            }
          }

          const auth = await resolveCliInspectAuth({
            auth: opts.auth,
            profile: opts.profile,
          });

          const result = await initFormFromUrl({
            url,
            name: opts.name,
            outPath: opts.out,
            force: opts.force,
            auth: auth?.auth,
            authProfile: auth?.authProfile,
            storagePath: auth?.storagePath,
          });
          logger.success(`Wrote ${linkPath(result.path)}`);
          logger.info(
            `${result.inspection.questionCount} question(s) · review placeholders before run`,
          );
          if (result.inspection.fetch?.gate) {
            logger.notice(
              `fetch gate=${result.inspection.fetch.gate}` +
                (result.inspection.fetch.usedAuth
                  ? ` · auth=${result.inspection.fetch.authProfile ?? "yes"}`
                  : ""),
            );
          }

          if (opts.cwd) {
            const local = await initFormFromUrl({
              url,
              name: result.name,
              outPath: join(process.cwd(), "forms", `${result.name}.yaml`),
              force: opts.force,
              auth: auth?.auth,
              authProfile: auth?.authProfile,
              storagePath: auth?.storagePath,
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
