import type { Command } from "commander";
import { executeShowArtifact } from "../run/show.js";

/** Top-level twin of `run show` — appears under list in root help (`sh, show <id>`). */
export function registerShowCommand(program: Command): void {
  program
    .command("show")
    .description("Show manifest (+ log tail) for a run/batch id")
    .argument("<id>", "Artifact id or prefix")
    .option("--json", "Raw JSON only", false)
    .option(
      "-v, --verbose",
      "For batches: expand each child run with full metadata",
      false,
    )
    .action((id: string, opts: { json: boolean; verbose: boolean }) => {
      executeShowArtifact(id, {
        json: opts.json,
        verbose: opts.verbose,
        footerOp: "show",
      });
    });
}
