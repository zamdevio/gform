/**
 * Short stamped comment block for form YAML writes (init / edit / rename / restore).
 * Regenerated on every materializing write — see maintainer/phases/policy.md.
 *
 * Always exactly one header: {@link stampFormYaml} strips any leading comment
 * block (including a previous stamp) before writing the canonical lines.
 * Does **not** rewrite form options, unique, or steps (unlike scaffolding a new init).
 */

import { docsPageUrl } from "../shared/constants/index.js";

const FORM_YAML_HEADER_MARKER = "# gform form —";

/** ≤ ~8 lines — keep in sync with docs/schema + edit agent handoff (policy P2 reviews). */
const FORM_YAML_HEADER_LINES = [
  `${FORM_YAML_HEADER_MARKER} ${docsPageUrl("schema")}`,
  `# agents — ${docsPageUrl("agents")}`,
  "# options: headed/repeat = starters (CLI/policy win); unique; variantMode rotate|random|zip",
  "# steps: text|radio|checkbox|select|file|next|back|submit|pause|wait (+ pool/pools/urls, note)",
  "# file: source.type local|gdrive|remote (+ accept/maxBytes); path files:<name> → $GFORM_HOME/files/",
  "# gform verify <form>  ·  view <form>  ·  edit <form> --ask  ·  run <form>  ·  files add|ls",
] as const;

/** Header block ending with a blank line (before `name:`). */
export function formatFormYamlHeader(): string {
  return `${FORM_YAML_HEADER_LINES.join("\n")}\n\n`;
}

/** True when the first non-empty line is our stamped header marker. */
export function hasCanonicalFormYamlHeader(raw: string): boolean {
  for (const line of raw.split(/\r?\n/)) {
    if (line === "") continue;
    return line.startsWith(FORM_YAML_HEADER_MARKER);
  }
  return false;
}

/**
 * Strip leading `#` comment / blank lines so a fresh stamp can replace them.
 * Removes a previous gform header and any other leading comment block.
 */
export function stripLeadingYamlComments(raw: string): string {
  const lines = raw.split(/\r?\n/);
  let i = 0;
  while (i < lines.length && (lines[i] === "" || lines[i]!.startsWith("#"))) {
    i += 1;
  }
  return lines.slice(i).join("\n").replace(/^\n+/, "");
}

/**
 * Replace any leading comment block with exactly one canonical header.
 * Idempotent: stamping twice yields the same string.
 */
export function stampFormYaml(body: string): string {
  return `${formatFormYamlHeader()}${stripLeadingYamlComments(body)}`;
}
