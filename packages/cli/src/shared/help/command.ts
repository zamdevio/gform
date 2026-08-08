import type { Command } from "commander";
import { CLI_NAME, docsCommandUrl, docsPageUrl } from "../constants/index.js";
import type { CommandHelpExtra } from "../../types/help/index.js";

const NOTE_LIVE =
  "On a TTY, run views a live worker panel by default. Opt out with -nl / --no-live.";
const NOTE_LIST = "Human lists respect global -T / -F (default top 10 unless --full).";
const NOTE_JSON = "Use global -j / --json when this command supports machine-readable output.";

/**
 * Invocation path keys (e.g. `run`, `run list`, `auth create`).
 * `docs` is a command slug under the docs site (`DOCS_SITE_ORIGIN/commands/<slug>`).
 */
const COMMAND_HELP_EXTRAS: Record<string, CommandHelpExtra> = {
  /** Root `gform` / `gform -h` / `gform help` (empty path). */
  "": {
    workflows: [
      "List forms              list",
      "View a form             view [form]",
      "Scaffold + fill         init <url> -n <form> → edit → verify → run",
      "Browse artifacts        run list · run view [id] · run delete [id]",
    ],
    examples: [
      `${CLI_NAME} list`,
      `${CLI_NAME} view <form>`,
      `${CLI_NAME} init https://docs.google.com/forms/d/e/…/viewform -n <form>`,
      `${CLI_NAME} run <form>`,
      `${CLI_NAME} run list`,
      `${CLI_NAME} help run`,
    ],
    related: ["list", "view", "run", "init", "doctor"],
    notes: [
      NOTE_LIST,
      NOTE_JSON,
      "Form names list, view, last, delete (and aliases ls, v, rm) are reserved — they collide with browse cmds.",
      "Artifact ids use run view / run v — top-level view is the form contract only.",
    ],
    docsPage: "guide",
  },
  list: {
    workflows: [
      "Browse library          list",
      "Limit rows              list -T 5",
      "JSON                    list -j",
    ],
    examples: [`${CLI_NAME} list`, `${CLI_NAME} list -T 5`, `${CLI_NAME} ls -F`],
    related: ["inspect", "run", "verify"],
    notes: [NOTE_LIST, NOTE_JSON],
    docs: "list",
  },
  view: {
    workflows: [
      "Inspect form YAML       view [form]",
      "JSON contract           view <form> -j",
      "Past run artifacts      run view [id]",
    ],
    examples: [
      `${CLI_NAME} view`,
      `${CLI_NAME} view <form>`,
      `${CLI_NAME} v <form>`,
      `${CLI_NAME} view <form> -j`,
      `${CLI_NAME} run view`,
    ],
    related: ["list", "edit", "verify", "run", "inspect"],
    notes: [
      NOTE_LIST,
      "Top-level view / v prints the resolved form — not run artifacts (use run view / run v).",
      "Omit the form on a TTY to pick from the library.",
    ],
    docs: "view",
  },
  init: {
    workflows: [
      "Scaffold from URL       init <url> -n <name>",
      "Write into library      init <url> -n <name>  (then add)",
    ],
    examples: [
      `${CLI_NAME} init https://docs.google.com/forms/d/e/…/viewform -n contact`,
      `${CLI_NAME} init <url> -n contact -o ./contact.yaml`,
    ],
    related: ["add", "edit", "verify", "run"],
    notes: [
      "Form names list, view, last (and aliases ls, v) are reserved for run subcommands.",
    ],
    docs: "init",
  },
  add: {
    examples: [`${CLI_NAME} add ./contact.yaml`, `${CLI_NAME} add ./contact.yaml -f`],
    related: ["list", "edit", "run"],
    notes: ["--save-as cannot use reserved run names (list, view, last, ls, v)."],
    docs: "add",
  },
  edit: {
    workflows: [
      "Interactive edit       edit [form]",
      "Open pools / unique    edit <form> --ask",
    ],
    examples: [`${CLI_NAME} edit`, `${CLI_NAME} edit contact`],
    related: ["verify", "run", "inspect", "files"],
    notes: [
      "Omit the form on a TTY to pick from the library.",
      "Use step pools when you plan --repeat so each wave gets distinct answers.",
      "File steps: --ask can pick from gform files (files:<name>) or a local path.",
    ],
    docs: "edit",
  },
  verify: {
    examples: [
      `${CLI_NAME} verify contact`,
      `${CLI_NAME} ver contact`,
      `${CLI_NAME} verify document --check -A`,
      `${CLI_NAME} ver document --check -A -y`,
    ],
    related: ["inspect", "run", "edit"],
    notes: [
      "Offline by default (schema + local/remote content).",
      "Live sync: --check (+ --auth for login-walled / file forms); -y applies without confirm.",
      "Stale / empty file accept → tip points here; runs never auto-rewrite YAML accept.",
    ],
    docs: "verify",
  },
  inspect: {
    examples: [
      `${CLI_NAME} inspect`,
      `${CLI_NAME} inspect contact`,
      `${CLI_NAME} inspect ./contact.yaml`,
    ],
    related: ["verify", "run", "doctor"],
    notes: ["Omit the target on a TTY to pick a form from the library (URLs still typed)."],
    docs: "inspect",
  },
  run: {
    workflows: [
      "Single run              run <form>",
      "Repeat + workers        run <form> -r 10 -C 5",
      "Print-and-go logs       run <form> -nl",
      "Browse artifacts        run list · run view [id] · run delete [id]",
    ],
    examples: [
      `${CLI_NAME} run <form>`,
      `${CLI_NAME} run <form> -r 5 -C 5`,
      `${CLI_NAME} run <form> -r 10 -C 3 -nl`,
      `${CLI_NAME} run <form> -H -pa`,
      `${CLI_NAME} run <form> --policy load`,
      `${CLI_NAME} run <form> -H`,
      `${CLI_NAME} run list`,
      `${CLI_NAME} run view`,
      `${CLI_NAME} run view <id>`,
    ],
    related: ["inspect", "policies", "auth", "clean"],
    notes: [
      NOTE_LIVE,
      "Default is headless; pass --headed / -H or --policy demo|watch to watch (YAML headed is ignored for run).",
      "If -C exceeds max 16 or -r, gform warns and caps workers.",
      "Live panel worker rows respect global -T / -F (default top 10; visible when -C > 10).",
      "unique / --skip-duplicates / --once print notices when armed and warns when they skip.",
      "Soft walls pause for human assist only on a headed TTY; headless never pauses (use -H / -ko).",
      "-pa / --prefer-ask asks at file rematch / login / browser / soft-wall forks (headed + TTY; headless ignores with warn; non-interactive refuses before run).",
      "-ko / --keep-open needs headed mode; headless ignores with warn.",
    ],
    docs: "run",
  },
  "run list": {
    examples: [
      `${CLI_NAME} run list`,
      `${CLI_NAME} run list --form <form>`,
      `${CLI_NAME} run list --status failed`,
    ],
    related: ["run view", "run delete", "clean artifacts"],
    notes: [NOTE_LIST],
    docs: "run",
  },
  "run view": {
    examples: [
      `${CLI_NAME} run view`,
      `${CLI_NAME} run view <id>`,
      `${CLI_NAME} run view <id> -v`,
    ],
    related: ["run list", "run delete", "restore"],
    notes: ["Omit the id on a TTY to pick from accessible artifacts."],
    docs: "run",
  },
  "run delete": {
    examples: [
      `${CLI_NAME} run delete`,
      `${CLI_NAME} run delete <id>`,
      `${CLI_NAME} run rm <id> --yes`,
    ],
    related: ["run list", "run view", "clean artifacts", "delete"],
    notes: [
      "Omit the id on a TTY to pick an artifact.",
      "Removes the artifact dir, refreshes the index cache, and drops matching history rows.",
      "After delete, unique / --once / --skip-duplicates no longer see that run.",
      "Top-level gform delete / rm removes library forms only — not artifacts.",
    ],
    docs: "run",
  },
  policies: {
    examples: [`${CLI_NAME} policies`, `${CLI_NAME} run <form> --policy safe`],
    related: ["run"],
    docs: "policies",
  },
  auth: {
    workflows: [
      "Create session          auth create",
      "Activate profile        auth activate <name>",
      "Verify cookie jar       auth verify",
    ],
    examples: [
      `${CLI_NAME} auth create`,
      `${CLI_NAME} auth list`,
      `${CLI_NAME} auth verify`,
      `${CLI_NAME} run <form> --auth`,
    ],
    related: ["run", "doctor", "browsers"],
    docs: "auth",
  },
  "auth create": {
    examples: [
      `${CLI_NAME} auth create`,
      `${CLI_NAME} auth cre work`,
      `${CLI_NAME} auth cre work -o chrome`,
    ],
    related: ["auth verify", "auth activate", "run"],
    docs: "auth",
  },
  "auth list": {
    examples: [`${CLI_NAME} auth list`, `${CLI_NAME} auth ls`],
    related: ["auth view", "auth activate"],
    notes: [NOTE_LIST],
    docs: "auth",
  },
  browsers: {
    workflows: [
      "Discover               browsers list",
      "Smoke launch           browsers check",
      "Set default            browsers default <id>",
    ],
    examples: [
      `${CLI_NAME} browsers list`,
      `${CLI_NAME} br ls`,
      `${CLI_NAME} br chk chrome`,
      `${CLI_NAME} browsers def chrome`,
    ],
    related: ["doctor", "auth", "run"],
    docs: "browsers",
  },
  doctor: {
    examples: [
      `${CLI_NAME} doctor`,
      `${CLI_NAME} doctor --auth`,
      `${CLI_NAME} doctor --browser`,
    ],
    related: ["auth", "browsers", "version"],
    docs: "doctor",
  },
  clean: {
    workflows: [
      "Artifacts only         clean artifacts",
      "Everything             clean all",
    ],
    examples: [
      `${CLI_NAME} clean art`,
      `${CLI_NAME} clean hist -y`,
      `${CLI_NAME} clean all -y`,
    ],
    related: ["run list", "run delete", "auth"],
    notes: ["Destructive paths confirm on TTY; non-TTY / CI need -y / --yes."],
    docs: "clean",
  },
  files: {
    workflows: [
      "Install upload          files add ./path/to/<file>",
      "Reference in YAML       path: files:<name>",
      "Browse library          files list",
    ],
    examples: [
      `${CLI_NAME} files add ./path/to/<file>`,
      `${CLI_NAME} files ls`,
      `${CLI_NAME} files v <name>`,
      `${CLI_NAME} files rm <name> -y`,
    ],
    related: ["verify", "run", "view", "edit"],
    notes: [
      "YAML local sources may use files:<name> → $GFORM_HOME/files/<name> (no path traversal).",
      "Stale accept lists: sync with gform verify <form> --check -A (runs never auto-rewrite YAML).",
      NOTE_LIST,
      NOTE_JSON,
    ],
    docs: "files",
  },
  "files list": {
    examples: [`${CLI_NAME} files list`, `${CLI_NAME} files ls`],
    related: ["files add", "files view"],
    notes: [NOTE_LIST],
    docs: "files",
  },
  "files add": {
    examples: [
      `${CLI_NAME} files add ./path/to/<file>`,
      `${CLI_NAME} files add ./path/to/<file> --as <name> -f`,
    ],
    related: ["files list", "verify", "edit"],
    docs: "files",
  },
  restore: {
    examples: [
      `${CLI_NAME} restore`,
      `${CLI_NAME} restore <id>`,
      `${CLI_NAME} rs <id> --save-as contact2`,
    ],
    related: ["run view", "add"],
    notes: [
      "Omit the id on a TTY to pick from artifacts.",
      "--save-as cannot use reserved run names (list, view, last, delete, ls, v, rm).",
    ],
    docs: "restore",
  },
  rename: {
    examples: [
      `${CLI_NAME} rename <to>`,
      `${CLI_NAME} rename contact contact2`,
      `${CLI_NAME} ren old new -f`,
    ],
    related: ["list", "add"],
    notes: [
      "One arg = new name (pick current). Two args = from → to.",
      "Target name cannot be a reserved run subcommand (list, view, last, delete, ls, v, rm).",
    ],
    docs: "rename",
  },
  version: {
    examples: [
      `${CLI_NAME} version`,
      `${CLI_NAME} -V`,
      `${CLI_NAME} version --check`,
    ],
    related: ["doctor"],
    docs: "version",
  },
  delete: {
    examples: [
      `${CLI_NAME} delete`,
      `${CLI_NAME} delete contact`,
      `${CLI_NAME} rm contact -y`,
    ],
    related: ["list", "clean", "run delete"],
    notes: [
      "Omit the target on a TTY to pick a form (`all` stays typed).",
      "Destructive — TTY confirms; CI / non-TTY need -y.",
      "Library forms only — use run delete / run rm for one artifact (+ history).",
    ],
    docs: "delete",
  },
  help: {
    examples: [
      `${CLI_NAME} help`,
      `${CLI_NAME} help run`,
      `${CLI_NAME} help auth create`,
    ],
    docs: "help",
  },
};

function helpCommandPath(cmd: Command): string {
  const parts: string[] = [];
  let cur: Command | null | undefined = cmd;
  while (cur && cur.parent) {
    parts.unshift(cur.name());
    cur = cur.parent;
  }
  if (parts[0] === CLI_NAME) parts.shift();
  return parts.join(" ");
}

function appendSection(lines: string[], header: string, body: string[]): void {
  if (!body.length) return;
  lines.push("", header);
  for (const line of body) lines.push(`  ${line}`);
}

/** Raw appendix for Commander formatHelp (before colorize). */
export function formatCommandHelpExtras(cmd: Command): string {
  const path = helpCommandPath(cmd);
  const extra = COMMAND_HELP_EXTRAS[path];
  if (!extra) return "";

  const lines: string[] = [];
  appendSection(lines, "Workflows:", extra.workflows ?? []);
  appendSection(lines, "Examples:", extra.examples ?? []);
  appendSection(
    lines,
    "Related:",
    extra.related?.length ? [extra.related.join("  ·  ")] : [],
  );
  appendSection(lines, "Notes:", extra.notes ?? []);
  if (extra.docsPage) {
    lines.push("", `Documentation: ${docsPageUrl(extra.docsPage)}`);
  } else if (extra.docs) {
    lines.push("", `Documentation: ${docsCommandUrl(extra.docs)}`);
  }
  return lines.length ? lines.join("\n") : "";
}
