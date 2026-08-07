import { describe, it, expect } from "vitest";
import { Command } from "commander";
import { formatCommandHelpExtras } from "../command.js";
import { stripAnsiVisible } from "../../ansi.js";
import { configureCliHelp } from "../../help.js";
import { DOCS_SITE_ORIGIN } from "../../constants/index.js";

describe("formatCommandHelpExtras", () => {
  it("appends workflows, examples, and documentation for run", () => {
    const program = new Command().name("gform");
    const run = program.command("run").description("run a form");
    const raw = formatCommandHelpExtras(run);
    expect(raw).toContain("Workflows:");
    expect(raw).toContain("Examples:");
    expect(raw).toContain("gform run <form>");
    expect(raw).toContain("Documentation:");
    expect(raw).toContain(`${DOCS_SITE_ORIGIN}/commands/run`);
  });

  it("appends root appendix for empty path", () => {
    const program = new Command().name("gform").description("root");
    const raw = formatCommandHelpExtras(program);
    expect(raw).toContain("Workflows:");
    expect(raw).toContain("Examples:");
    expect(raw).toContain("gform view <form>");
    expect(raw).toContain("Documentation:");
    expect(raw).toContain(`${DOCS_SITE_ORIGIN}/guide`);
  });

  it("returns empty for unknown paths", () => {
    const program = new Command().name("gform");
    const ghost = program.command("ghost");
    expect(formatCommandHelpExtras(ghost)).toBe("");
  });

  it("wires into formatHelp", () => {
    const program = new Command().name("gform").description("root");
    configureCliHelp(program);
    program.command("run").description("run a form");
    const colored = program.commands[0]!.helpInformation();
    const text = stripAnsiVisible(colored);
    expect(text).toContain("Examples:");
    expect(text).toContain("Documentation:");
    expect(text).toContain("/commands/run");
    expect(text).toMatch(/Usage:\s+gform run/);
    expect(colored.endsWith("\n")).toBe(true);
  });
});
