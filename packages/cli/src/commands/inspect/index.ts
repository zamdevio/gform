import type { Command } from "commander";
import { loadFormConfig, inspectFormUrl } from "@zamdevio/gform-core";
import { lookupFromOpts } from "../../shared/helpers.js";
import { pickFormName } from "../../shared/pick/index.js";
import { getCliRunOptions } from "../../shared/run-options.js";
import { attachWallTimer } from "../../shared/timer/index.js";
import { resolveCliInspectAuth } from "../../shared/auth-opts.js";
import { renderInspection } from "./render.js";

export function registerInspectCommand(program: Command): void {
  program
    .command("inspect")
    .description("Fetch form metadata + risk flags (use --auth for login-walled forms)")
    .argument(
      "[target]",
      "Form name, YAML path, or Google Form URL (TTY form picker if omitted)",
    )
    .option("--forms-dir <dir>", "Override forms lookup root")
    .option("--json", "JSON output", false)
    .option("--auth", "Fetch with saved Google session (needed for file-upload forms)", false)
    .option("--profile <name>", "Auth profile (implies --auth)")
    .action(
      async (
        target: string | undefined,
        opts: {
          formsDir?: string;
          json: boolean;
          auth: boolean;
          profile?: string;
        },
      ) => {
        const timer = attachWallTimer();
        try {
          const run = getCliRunOptions();
          const lookup = lookupFromOpts(opts);
          const resolved =
            target?.trim() ||
            (await pickFormName(lookup, {
              usage:
                "Pass a form name, path, or URL (non-interactive). Example: gform inspect <form>",
            }));
          const url = /^https?:\/\//i.test(resolved)
            ? resolved
            : loadFormConfig(resolved, lookup).url;

          const auth = await resolveCliInspectAuth({
            auth: opts.auth,
            profile: opts.profile,
          });

          const inspection = await inspectFormUrl(url, {
            auth: auth?.auth,
            authProfile: auth?.authProfile,
            storagePath: auth?.storagePath,
          });
          if (opts.json || run.json) {
            console.log(
              run.jsonPretty !== false
                ? JSON.stringify(inspection, null, 2)
                : JSON.stringify(inspection),
            );
            return;
          }
          renderInspection(inspection, timer.elapsedMs());
        } finally {
          timer.dispose();
        }
      },
    );
}
