/**
 * Printed after a successful editor session (`gform edit` / `--editor`).
 * Paste into any coding agent so it learns the schema + this form before
 * asking how the user wants pools / variants.
 */
import {
  docsCommandUrl,
  docsPageUrl,
  formConfigSchemaBlobUrl,
} from "../shared/constants/index.js";

export function formatEditorAgentPrompt(formPath: string): string {
  const agentsDocs = docsPageUrl("agents");
  const schemaDocs = docsPageUrl("schema");
  const schemaSource = formConfigSchemaBlobUrl();

  return [
    "=== gform agent handoff (paste into your coding agent) ===",
    "",
    "You are helping configure a gform form YAML for Google Forms automation.",
    "",
    "1) Learn the contract BEFORE editing answers:",
    `   - Agent mastery (flags, auth, browsers, artifacts, JSON): ${agentsDocs}`,
    `   - Form YAML schema (steps / options / pools): ${schemaDocs}`,
    `   - Zod schema source of truth: ${schemaSource}`,
    "   - Understand: steps[].action (text|radio|checkbox|select|file|next|submit|pause|wait),",
    "     pool / pools / urls, options.variantMode (rotate|random|zip),",
    "     options.unique, options.repeat,",
    "     file source.type local|gdrive|remote (+ accept/maxBytes; pool/urls for variants).",
    "     Prefer path: files:<name> for library uploads (gform files add ./path/to/<file>).",
    `   - File uploads deep dive: ${docsPageUrl("file-uploads")}`,
    `   - Files library: ${docsCommandUrl("files")}`,
    "",
    "2) Open THIS form file and summarize what is already there:",
    `   ${formPath}`,
    "",
    "3) ASK the user (do not assume) how they want runs to vary:",
    "   - rotate pools — deterministic by run index (pool[0], pool[1], …)",
    "   - random pools — pick randomly each run",
    "   - zip — shared index: name[i] stays with email[i] (equal pool lengths required)",
    "   - unique fields / --repeat / headed vs headless / auth needs",
    "",
    "4) After they answer, edit the YAML to match (pools, variantMode, unique, values).",
    "5) Tell them to verify then run, e.g.:",
    "   gform verify <form>",
    "   gform view <form>          # pool lengths / zip persona preview",
    "   gform run <form> -r N      # add --headed / --auth as needed",
    "   gform run view <id>        # inspect artifacts after a fail (see agents docs)",
    "",
    "=== end handoff ===",
  ].join("\n");
}
