import { Command } from "commander";
import {
  GformError,
  getGformHome,
  setDebugEnabled,
  setHostEmit,
  setActiveOp,
  networkErrorMessage,
  type OperationId,
} from "@zamdevio/gform-core";
import { preprocessArgv } from "./argv/index.js";
import { bootstrap, argvHas, setArgvSnapshot } from "./shared/helpers.js";
import { registerCommands } from "./commands/register.js";
import { configureStyle } from "./shared/style.js";
import { configureCliHelp, help } from "./shared/help.js";
import {
  getActiveFooterOp,
  setActiveFooterOp,
} from "./shared/active-op.js";
import { commandPath, maybePrintCommandBanner, resetCommandBannerState } from "./shared/banner.js";
import { CLI_ROOT_TAGLINE } from "./shared/constants/index.js";
import { listing } from "./shared/listing/index.js";
import { logger } from "./shared/logger/index.js";
import { canPrintCommandBanner } from "./shared/logger/policy.js";
import { isPickCancelled } from "./shared/pick/index.js";
import { createCliRunEmitter } from "./shared/run/render.js";
import { getCliRunOptions, setCliRunOptions } from "./shared/run-options.js";
import { ensureUpdateCacheRefreshed } from "./shared/update/index.js";

function parseJsonPretty(raw: unknown): boolean {
  if (raw === undefined || raw === true || raw === "true" || raw === "1") return true;
  if (raw === false || raw === "false" || raw === "0") return false;
  return true;
}

function syncRunOptionsFromGlobals(program: Command): void {
  const opts = program.opts<{
    debug?: boolean;
    quiet?: boolean;
    silent?: boolean;
    json?: boolean;
    jsonPretty?: string | boolean;
    noColor?: boolean;
    noLogChannel?: boolean;
    noLogPrefix?: boolean;
    noBanner?: boolean;
    top?: string;
    full?: boolean;
  }>();

  const noColor =
    Boolean(opts.noColor) || argvHas("--no-color") || Boolean(process.env.NO_COLOR);
  configureStyle(noColor);

  const topRaw = opts.top != null ? Number(opts.top) : 10;
  const top = Number.isFinite(topRaw) && topRaw > 0 ? Math.floor(topRaw) : 10;

  setCliRunOptions({
    debug: Boolean(opts.debug) || argvHas("--debug"),
    quiet: Boolean(opts.quiet) || argvHas("--quiet") || argvHas("-q"),
    silent: Boolean(opts.silent) || argvHas("--silent") || argvHas("-s"),
    json: Boolean(opts.json) || argvHas("--json") || argvHas("-j"),
    jsonPretty: parseJsonPretty(opts.jsonPretty),
    noColor,
    noLogChannel:
      Boolean(opts.noLogChannel) || argvHas("--no-log-channel") || argvHas("-nlc"),
    noLogPrefix: Boolean(opts.noLogPrefix) || argvHas("--no-log-prefix") || argvHas("-nlp"),
    noBanner:
      Boolean(opts.noBanner) || argvHas("--no-banner") || argvHas("-nb"),
    top,
    full: Boolean(opts.full) || argvHas("--full") || argvHas("-F"),
  });

  const run = getCliRunOptions();
  setDebugEnabled(run.debug);
  setHostEmit(run.json ? undefined : createCliRunEmitter(run));
}

export async function runCli(argv = process.argv): Promise<void> {
  const args = preprocessArgv(argv);
  setArgvSnapshot(args);
  resetCommandBannerState();
  bootstrap();
  configureStyle(
    argvHas("--no-color") || Boolean(process.env.NO_COLOR),
  );
  // Early so `formatHelp` / `-h` see `--no-banner` before preAction.
  setCliRunOptions({
    noBanner: argvHas("--no-banner") || argvHas("-nb"),
    noColor: argvHas("--no-color") || Boolean(process.env.NO_COLOR),
  });

  const program = new Command();
  program
    .name("gform")
    .description(CLI_ROOT_TAGLINE)
    // Version is `gform version` / `-V` (argv rewrite) — no Commander `--version`.
    .option(
      "-d, --debug",
      "Verbose diagnostics on stderr + run.log (content resolve/fetch/accept, fill, inspect)",
      false,
    )
    .option("-q, --quiet", "Less non-essential output", false)
    .option("-s, --silent", "Suppress info/warn (errors still print)", false)
    .option("-j, --json", "Machine-readable output (commands that support it)", false)
    .option("--json-pretty <bool>", "Pretty-print JSON when --json is on (default: true)", "true")
    .option("--no-color", "Disable ANSI colors", false)
    .option("--no-log-channel", "Omit [info]/[warn] tags on human log lines", false)
    .option("--no-log-prefix", "Omit [gform] prefix on human log lines", false)
    .option("--no-banner", "Skip the command box banner", false)
    .option("-T, --top <n>", "List limit for human/list outputs", "10")
    .option("-F, --full", "Show full lists (ignore --top)", false)
    // Multi-char shorts (-jp, -ncl, -nlc, -nlp, -nb) + command aliases: argv/preprocessArgv
    .hook("preAction", async (_thisCommand, actionCommand) => {
      syncRunOptionsFromGlobals(program);
      const path = commandPath(actionCommand, program);
      setActiveFooterOp(path || actionCommand.name());
      const name = actionCommand.name();
      const op = (name === "gform" ? "gform" : name) as OperationId;
      setActiveOp(op);
      const run = getCliRunOptions();
      await ensureUpdateCacheRefreshed({ jsonOutput: run.json });
      if (canPrintCommandBanner(run)) {
        await maybePrintCommandBanner(actionCommand, program);
      }
      logger.debug(`GFORM_HOME=${getGformHome()}`);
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

  // Unknown tokens land here (not "too many arguments"). Real subcommands win.
  program.allowExcessArguments(true).action(function unknownOrHelp(this: Command) {
    const extras = this.args;
    if (extras.length > 0) {
      syncRunOptionsFromGlobals(program);
      logger.err(`unknown command '${String(extras[0])}'`);
      logger.tip("Run gform — or gform help — for the command list.");
      program.outputHelp();
      process.exitCode = 1;
      return;
    }
    program.outputHelp();
  });

  try {
    await program.parseAsync(args);
  } catch (error) {
    if (isPickCancelled(error)) {
      logger.err(error.message);
      listing.footer(
        getActiveFooterOp() || "gform",
        "fail",
        error.elapsedMs,
      );
      process.exitCode = 1;
      return;
    }
    if (error instanceof GformError) {
      logger.err(error.message.split("\n")[0] ?? error.message);
      for (const line of error.message.split("\n").slice(1)) {
        if (line.trim()) logger.notice(line.trim());
      }
      const cause = error.cause instanceof Error ? error.cause.message.trim() : "";
      if (cause && !error.message.includes(cause)) {
        logger.err(cause);
      }
      process.exitCode = 1;
      return;
    }
    const msg = networkErrorMessage(error);
    logger.err(msg);
    if (getCliRunOptions().debug && error instanceof Error && error.stack) {
      logger.err(error.stack);
    }
    process.exitCode = 1;
  }
}
