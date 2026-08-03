import type { Command } from "commander";
import { registerListCommand } from "./list/index.js";
import { registerShowCommand } from "./show/index.js";
import { registerPoliciesCommand } from "./policies/index.js";
import { registerInspectCommand } from "./inspect/index.js";
import { registerInitCommand } from "./init/index.js";
import { registerAddCommand } from "./add/index.js";
import { registerRenameCommand } from "./rename/index.js";
import { registerEditCommand } from "./edit/index.js";
import { registerVerifyCommand } from "./verify/index.js";
import { registerDeleteCommand } from "./delete/index.js";
import { registerCleanCommand } from "./clean/index.js";
import { registerRunCommand } from "./run/index.js";
import { registerAuthCommand } from "./auth/index.js";
import { registerBrowsersCommand } from "./browsers/index.js";
import { registerDoctorCommand } from "./doctor/index.js";
import { registerRestoreCommand } from "./restore/index.js";
import { registerVersionCommand } from "./version/index.js";

export function registerCommands(program: Command): void {
  registerListCommand(program);
  registerShowCommand(program);
  registerPoliciesCommand(program);
  registerInspectCommand(program);
  registerInitCommand(program);
  registerAddCommand(program);
  registerRenameCommand(program);
  registerEditCommand(program);
  registerVerifyCommand(program);
  registerDeleteCommand(program);
  registerCleanCommand(program);
  registerRunCommand(program);
  registerRestoreCommand(program);
  registerVersionCommand(program);
  registerAuthCommand(program);
  registerBrowsersCommand(program);
  registerDoctorCommand(program);
}
