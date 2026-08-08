import { describe, it, expect } from "vitest";
import {
  preprocessArgv,
  resolveHelpTopicToken,
  injectCommandAliasesIntoHelp,
} from "../index.js";
import {
  injectGroupSubcommandAliases,
  injectRootCommandAliases,
} from "../inject-help.js";
import { lookupFlagAlias } from "../flagAliases.js";

function argv(...args: string[]): string[] {
  return ["node", "/bin/gform", ...args];
}

describe("preprocessArgv", () => {
  it("maps top-level positional aliases", () => {
    expect(preprocessArgv(argv("ls"))).toEqual(argv("list"));
    expect(preprocessArgv(argv("rm", "contact"))).toEqual(argv("delete", "contact"));
    expect(preprocessArgv(argv("ver", "contact"))).toEqual(argv("verify", "contact"));
    expect(preprocessArgv(argv("insp", "contact"))).toEqual(argv("inspect", "contact"));
    expect(preprocessArgv(argv("pol"))).toEqual(argv("policies"));
    expect(preprocessArgv(argv("ren", "a", "b"))).toEqual(argv("rename", "a", "b"));
    expect(preprocessArgv(argv("br", "list"))).toEqual(argv("browsers", "list"));
    expect(preprocessArgv(argv("rs", "abc"))).toEqual(argv("restore", "abc"));
    expect(preprocessArgv(argv("v", "abc"))).toEqual(argv("view", "abc"));
  });

  it("maps run group subcommand aliases", () => {
    expect(preprocessArgv(argv("run", "ls"))).toEqual(argv("run", "list"));
    expect(preprocessArgv(argv("browsers", "ls"))).toEqual(
      argv("browsers", "list"),
    );
    expect(preprocessArgv(argv("br", "ls"))).toEqual(argv("browsers", "list"));
    expect(preprocessArgv(argv("br", "chk", "chrome"))).toEqual(
      argv("browsers", "check", "chrome"),
    );
    expect(preprocessArgv(argv("browsers", "def"))).toEqual(
      argv("browsers", "default"),
    );
    expect(preprocessArgv(argv("browsers", "set", "chrome"))).toEqual(
      argv("browsers", "setup", "chrome"),
    );
    expect(preprocessArgv(argv("auth", "ls"))).toEqual(argv("auth", "list"));
    expect(preprocessArgv(argv("auth", "cre", "work"))).toEqual(
      argv("auth", "create", "work"),
    );
    expect(preprocessArgv(argv("auth", "act", "work"))).toEqual(
      argv("auth", "activate", "work"),
    );
    expect(preprocessArgv(argv("auth", "ver", "work"))).toEqual(
      argv("auth", "verify", "work"),
    );
    expect(preprocessArgv(argv("auth", "v", "work"))).toEqual(
      argv("auth", "view", "work"),
    );
    expect(preprocessArgv(argv("auth", "rm", "work", "-y"))).toEqual(
      argv("auth", "delete", "work", "--yes"),
    );
    expect(preprocessArgv(argv("clean", "art", "-y"))).toEqual(
      argv("clean", "artifacts", "--yes"),
    );
    expect(preprocessArgv(argv("clean", "hist", "-y"))).toEqual(
      argv("clean", "history", "--yes"),
    );
    expect(preprocessArgv(argv("files", "ls"))).toEqual(argv("files", "list"));
    expect(preprocessArgv(argv("files", "v", "a.pdf"))).toEqual(
      argv("files", "view", "a.pdf"),
    );
    expect(preprocessArgv(argv("files", "rm", "a.pdf", "-y"))).toEqual(
      argv("files", "delete", "a.pdf", "--yes"),
    );
    expect(preprocessArgv(argv("files", "add", "x.pdf", "-a", "y.pdf", "-f"))).toEqual(
      argv("files", "add", "x.pdf", "--as", "y.pdf", "--force"),
    );
    expect(preprocessArgv(argv("run", "v", "abc"))).toEqual(argv("run", "view", "abc"));
    expect(preprocessArgv(argv("run", "rm", "abc"))).toEqual(argv("run", "delete", "abc"));
    expect(preprocessArgv(argv("run", "contact"))).toEqual(argv("run", "contact"));
  });

  it("rewrites aliases after leading global flags", () => {
    expect(preprocessArgv(argv("-j", "ls"))).toEqual(argv("--json", "list"));
    expect(preprocessArgv(argv("-T", "5", "ls"))).toEqual(argv("--top", "5", "list"));
  });

  it("expands multi-char global short flags", () => {
    expect(preprocessArgv(argv("list", "-ncl"))).toEqual(argv("list", "--no-color"));
    expect(preprocessArgv(argv("list", "-nlc"))).toEqual(argv("list", "--no-log-channel"));
    expect(preprocessArgv(argv("list", "-nlp"))).toEqual(argv("list", "--no-log-prefix"));
    expect(preprocessArgv(argv("list", "-nb"))).toEqual(argv("list", "--no-banner"));
    expect(preprocessArgv(argv("list", "-jp"))).toEqual(
      argv("list", "--json-pretty", "true"),
    );
    expect(preprocessArgv(argv("list", "-jp", "false"))).toEqual(
      argv("list", "--json-pretty", "false"),
    );
  });

  it("expands run-scoped short flags", () => {
    expect(preprocessArgv(argv("run", "contact", "-P", "demo", "-A"))).toEqual(
      argv("run", "contact", "--policy", "demo", "--auth"),
    );
    expect(preprocessArgv(argv("run", "contact", "-r", "3", "-C", "2"))).toEqual(
      argv("run", "contact", "--repeat", "3", "--concurrency", "2"),
    );
    expect(
      preprocessArgv(
        argv("run", "contact", "-D", "2s", "-pr", "work", "-vm", "random", "-sd", "-si", "-na", "-ko", "-nl", "-pa", "-H"),
      ),
    ).toEqual(
      argv(
        "run",
        "contact",
        "--delay",
        "2s",
        "--profile",
        "work",
        "--variant-mode",
        "random",
        "--skip-duplicates",
        "--skip-inspect",
        "--no-assist",
        "--keep-open",
        "--no-live",
        "--prefer-ask",
        "--headed",
      ),
    );
  });

  it("expands init / force shorts", () => {
    expect(
      preprocessArgv(argv("init", "https://example.com", "-n", "x", "-o", "/tmp/x.yaml", "-f")),
    ).toEqual(
      argv("init", "https://example.com", "--name", "x", "--out", "/tmp/x.yaml", "--force"),
    );
    expect(preprocessArgv(argv("add", "x", "-f"))).toEqual(argv("add", "x", "--force"));
    expect(preprocessArgv(argv("ren", "a", "b", "-f"))).toEqual(
      argv("rename", "a", "b", "--force"),
    );
    expect(
      preprocessArgv(argv("rs", "abcd", "-a", "contact2", "-f")),
    ).toEqual(argv("restore", "abcd", "--save-as", "contact2", "--force"));
    expect(preprocessArgv(argv("run", "rm", "abcd", "-f", "-y"))).toEqual(
      argv("run", "delete", "abcd", "--force", "--yes"),
    );
    expect(preprocessArgv(argv("clean", "art", "-f", "-y"))).toEqual(
      argv("clean", "artifacts", "--force", "--yes"),
    );
    expect(preprocessArgv(argv("edit", "contact", "-ak", "-e", "vim", "-p"))).toEqual(
      argv("edit", "contact", "--ask", "--editor", "vim", "--print"),
    );
    expect(preprocessArgv(argv("auth", "cre", "work", "-o", "chrome", "-u", "https://x"))).toEqual(
      argv("auth", "create", "work", "--open", "chrome", "--url", "https://x"),
    );
    expect(preprocessArgv(argv("doctor", "-A", "-B"))).toEqual(
      argv("doctor", "--auth", "--browser"),
    );
    expect(preprocessArgv(argv("verify", "doc", "--check", "-A", "-y"))).toEqual(
      argv("verify", "doc", "--check", "--auth", "--yes"),
    );
    expect(preprocessArgv(argv("ver", "doc", "-A", "-pr", "work"))).toEqual(
      argv("verify", "doc", "--auth", "--profile", "work"),
    );
  });

  it("expands shared -fd and -y", () => {
    expect(preprocessArgv(argv("list", "-fd", "/tmp/forms"))).toEqual(
      argv("list", "--forms-dir", "/tmp/forms"),
    );
    expect(preprocessArgv(argv("rm", "contact", "-y"))).toEqual(
      argv("delete", "contact", "--yes"),
    );
    expect(preprocessArgv(argv("clean", "artifacts", "-y"))).toEqual(
      argv("clean", "artifacts", "--yes"),
    );
  });

  it("does not invent validate as a second full name", () => {
    expect(preprocessArgv(argv("validate"))).toEqual(argv("validate"));
    expect(preprocessArgv(argv("val"))).toEqual(argv("val"));
  });

  it("rewrites -V to version when no command is present", () => {
    expect(preprocessArgv(argv("-V"))).toEqual(argv("version"));
    expect(preprocessArgv(argv("-V", "--check"))).toEqual(argv("version", "--check"));
  });

  it("does not rewrite -V when a subcommand is already present", () => {
    expect(preprocessArgv(argv("doctor", "-V"))).toEqual(argv("doctor", "-V"));
  });
});

describe("resolveHelpTopicToken", () => {
  it("resolves top-level and group subcommand aliases", () => {
    expect(resolveHelpTopicToken(null, "ver")).toBe("verify");
    expect(resolveHelpTopicToken(null, "br")).toBe("browsers");
    expect(resolveHelpTopicToken(null, "ls")).toBe("list");
    expect(resolveHelpTopicToken(null, "v")).toBe("view");
    expect(resolveHelpTopicToken("run", "ls")).toBe("list");
    expect(resolveHelpTopicToken("run", "v")).toBe("view");
    expect(resolveHelpTopicToken("browsers", "ls")).toBe("list");
    expect(resolveHelpTopicToken("browsers", "chk")).toBe("check");
    expect(resolveHelpTopicToken("auth", "ls")).toBe("list");
    expect(resolveHelpTopicToken("auth", "cre")).toBe("create");
    expect(resolveHelpTopicToken("auth", "act")).toBe("activate");
    expect(resolveHelpTopicToken("clean", "art")).toBe("artifacts");
  });
});

describe("lookupFlagAlias", () => {
  it("returns undefined for unknown shorts", () => {
    expect(lookupFlagAlias("-zzz", "run")).toBeUndefined();
  });

  it("scopes -P to run --policy", () => {
    expect(lookupFlagAlias("-P", "run")).toBe("--policy");
    expect(lookupFlagAlias("-P", "list")).toBeUndefined();
  });

  it("scopes -f to force on init/add/rename only", () => {
    expect(lookupFlagAlias("-f", "init")).toBe("--force");
    expect(lookupFlagAlias("-f", "add")).toBe("--force");
    expect(lookupFlagAlias("-f", "run")).toBeUndefined();
    expect(lookupFlagAlias("-f", "run delete")).toBe("--force");
    expect(lookupFlagAlias("-f", "clean artifacts")).toBe("--force");
  });
});

describe("injectRootCommandAliases", () => {
  it("prefixes mnemonic aliases on root Commands rows", () => {
    const raw = [
      "Commands:",
      "  list                   forms on the search path",
      "  verify [options]       zod-check",
      "  delete [options]       remove library forms",
      "  browsers               launch browsers",
      "  init [options]         scaffold",
      "",
      "Options:",
      "  --json-pretty <bool>   pretty json",
      "  --no-color             plain",
      "  --no-log-channel       no channel",
      "  --no-log-prefix        no prefix",
      "  --no-banner            no box",
    ].join("\n");
    const out = injectRootCommandAliases(raw);
    expect(out).toContain("ls, list");
    expect(out).toContain("ver, verify");
    expect(out).toContain("rm, delete");
    expect(out).toContain("br, browsers");
    expect(out).not.toContain("browser, browsers");
    expect(out).toContain("init [options]");
    expect(out).not.toContain("ver, init");
    expect(out).toContain("-jp, --json-pretty");
    expect(out).toContain("-ncl, --no-color");
    expect(out).toContain("-nlc, --no-log-channel");
    expect(out).toContain("-nlp, --no-log-prefix");
    expect(out).toContain("-nb, --no-banner");
  });
});

describe("injectGroupSubcommandAliases", () => {
  it("prefixes run subcommand aliases and option shorts", () => {
    const raw = [
      "Commands:",
      "  list                   past runs",
      "  view [options]         manifest",
      "  last                   most recent",
      "",
      "Options:",
      "  --policy <name>        preset",
      "  --forms-dir <dir>      forms root",
      "  --delay <duration>     wait",
      "  --profile <name>       auth",
      "  --variant-mode <mode>  rotate|random|zip",
      "  --skip-duplicates      dedupe",
    ].join("\n");
    const out = injectGroupSubcommandAliases(raw, "run");
    expect(out).toContain("ls, list");
    expect(out).toContain("v, view");
    expect(out).toContain("last");
    expect(out).toContain("-P, --policy");
    expect(out).toContain("-D, --delay");
    expect(out).toContain("-pr, --profile");
    expect(out).toContain("-vm, --variant-mode");
    expect(out).toContain("-sd, --skip-duplicates");
    expect(out).toContain("-fd, --forms-dir");
  });
});

describe("injectCommandAliasesIntoHelp", () => {
  it("injects root aliases when cmd is root", () => {
    const raw = ["Commands:", "  list                   forms", ""].join("\n");
    const fakeRoot = {
      name: () => "gform",
      parent: null,
    } as unknown as import("commander").Command;
    expect(injectCommandAliasesIntoHelp(raw, fakeRoot, "gform")).toContain("ls, list");
  });

  it("injects -j onto subcommand --json (and -fd onto --forms-dir)", () => {
    const raw = [
      "Options:",
      "  --forms-dir <dir>      forms root",
      "  --json                 JSON output",
      "",
    ].join("\n");
    const fakeView = {
      name: () => "view",
      parent: { name: () => "gform", parent: null },
    } as unknown as import("commander").Command;
    const out = injectCommandAliasesIntoHelp(raw, fakeView, "gform");
    expect(out).toContain("-fd, --forms-dir");
    expect(out).toContain("-j, --json");
  });
});
