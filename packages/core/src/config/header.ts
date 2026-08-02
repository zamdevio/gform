/**
 * Short stamped comment block for form YAML writes (init / edit / restore).
 * Regenerated on every materializing write — see maintainer/phases/policy.md.
 *
 * Always exactly one header: {@link stampFormYaml} strips any leading comment
 * block (including a previous stamp) before writing the canonical lines.
 */

export const FORM_YAML_HEADER_MARKER = "# gform form —";

export const FORM_YAML_HEADER_LINES = [
  `${FORM_YAML_HEADER_MARKER} https://thegform.pages.dev/commands/edit`,
  "# options: headed/repeat = starters (CLI/policy win); unique; variantMode rotate|random|zip",
  "# zip = equal-length pools → persona row i on --repeat",
  "# steps: radio|checkbox|text|select|next|back|submit|pause|wait (+ pool/pools, note)",
  "# gform show <form>  ·  gform edit <form> --ask  ·  gform inspect <form>",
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
