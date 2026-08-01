import { Command } from "commander";
import { GformError, logger, setDebugEnabled, getGformHome } from "@zamdevio/gform-core";
import { bootstrap, argvHas } from "./shared/helpers.js";
import { registerCommands } from "./commands/register.js";
import { configureStyle } from "./shared/style.js";
import { configureCliHelp, help } from "./shared/help.js";
import { maybePrintCommandBanner } from "./shared/banner.js";
import { CLI_ROOT_TAGLINE } from "./shared/ansi.js";

export async function runCli(argv = process.argv): Promise<void> {
  bootstrap();
  configureStyle(argvHas("--no-color") || Boolean(process.env.NO_COLOR));

  const program = new Command();
  program
    .name("gform")
    .description(CLI_ROOT_TAGLINE)
    .version("1.0.0")
    .option("--debug", "God-tier developer diagnostics on stderr + run.log", false)
    .option("--no-color", "Disable ANSI colors", false)
    .hook("preAction", (thisCommand, actionCommand) => {
      const opts = thisCommand.optsWithGlobals?.() ?? thisCommand.opts();
      if (opts.debug || argvHas("--debug")) setDebugEnabled(true);
      if (opts.noColor || argvHas("--no-color")) configureStyle(true);
      logger.debug(`GFORM_HOME=${getGformHome()}`);
      maybePrintCommandBanner(actionCommand, program);
    });

  configureCliHelp(program);
  registerCommands(program);

  program
    .command("help")
    .description("Show help for a command")
    .argument("[command]", "Command name")
    .action((command?: string) => {
      help(program, command);
    });

  program.action(() => {
    program.outputHelp();
  });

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
