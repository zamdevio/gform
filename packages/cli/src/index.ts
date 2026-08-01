import { Command } from "commander";
import { GformError, logger, setDebugEnabled, getGformHome } from "@gform/core";
import { bootstrap, argvHas } from "./shared/helpers.js";
import { registerCommands } from "./commands/register.js";

export async function runCli(argv = process.argv): Promise<void> {
  bootstrap();

  const program = new Command();
  program
    .name("gform")
    .description("Portable Google Forms automation CLI")
    .version("1.0.0")
    .option("--debug", "God-tier developer diagnostics on stderr + run.log", false)
    .hook("preAction", (thisCommand) => {
      const opts = thisCommand.optsWithGlobals?.() ?? thisCommand.opts();
      if (opts.debug || argvHas("--debug")) setDebugEnabled(true);
      logger.debug(`GFORM_HOME=${getGformHome()}`);
    });

  registerCommands(program);

  try {
    await program.parseAsync(argv);
  } catch (error) {
    if (error instanceof GformError) {
      logger.error(error.message);
      if (error.cause instanceof Error) logger.error(error.cause.message);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}
