import type { Command } from "commander";
import { listPolicies } from "@zamdevio/gform-core";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";
import { logger } from "../../shared/logger/index.js";
import { attachWallTimer } from "../../shared/timer/index.js";

export function registerPoliciesCommand(program: Command): void {
  program
    .command("policies")
    .description("List named run policy presets")
    .option("--json", "JSON output", false)
    .action((opts: { json: boolean }) => {
      const timer = attachWallTimer();
      try {
        const run = getCliRunOptions();
        const policies = listPolicies();
        if (opts.json || run.json) {
          const pretty = run.jsonPretty !== false;
          console.log(pretty ? JSON.stringify(policies, null, 2) : JSON.stringify(policies));
          return;
        }
        if (!policies.length) {
          logger.warn("No policies registered.");
          listing.footer("policies", "ok", timer.elapsedMs());
          return;
        }
        const slice = applyListPolicy(policies, listPolicyFromRun(run));
        listing.meta({
          policies: String(policies.length),
          shown: slice.truncated ? `${slice.shown.length}/${slice.total}` : String(slice.total),
        });
        listing.blank();
        listing.section("Presets");
        for (const policy of slice.shown) {
          const d = policy.defaults;
          listing.bullet(
            `${style.bold(policy.name)}  ${style.dim("—")} ${style.white(policy.description)}`,
          );
          listing.detail(
            `repeat=${d.repeat ?? 1} ${style.dim("·")} concurrency=${d.concurrency ?? 1}`,
          );
        }
        listing.moreHidden(slice);
        listing.blank();
        listing.summary("Usage: gform run <form> --policy load");
        listing.footer("policies", "ok", timer.elapsedMs());
      } finally {
        timer.dispose();
      }
    });
}
