import type { FormModel, ParseFormModelInput } from "../../../types/inspect/index.js";
import { parseFbPublicLoadData, stripHtml } from "./html.js";
import { detectFlags, parseFormItems } from "./items.js";
import {
  applyFileUploadHint,
  extractFileUploadHints,
} from "./file-hint.js";
import { formPageCount } from "./pages.js";

/**
 * Shared Google Forms parse pipe — HTML + FB_PUBLIC_LOAD_DATA_ → FormModel.
 * Inspect / init / preflight / later view must consume this (not re-parse FB).
 */
export function parseFormModel(input: ParseFormModelInput): FormModel {
  const { html, url, finalUrl } = input;
  const data = parseFbPublicLoadData(html);
  const flags = detectFlags(html, data, finalUrl);
  const notes: string[] = [];

  let formId: string | null = null;
  let title: string | null = null;
  let description: string | null = null;
  let items: FormModel["items"] = [];
  let unknownTypeCodes: number[] = [];

  if (data) {
    formId = typeof data[14] === "string" ? data[14] : null;
    title = typeof data[3] === "string" ? data[3] : null;
    if (Array.isArray(data[1])) {
      if (typeof data[1][0] === "string") {
        const d = stripHtml(data[1][0]).trim();
        description = d || null;
      }
      if (typeof data[1][8] === "string") title = data[1][8];
    }
    const parsed = parseFormItems(data);
    items = parsed.items;
    unknownTypeCodes = parsed.unknownTypeCodes;
  } else {
    notes.push(
      "FB_PUBLIC_LOAD_DATA_ not found — form may require login or be unavailable.",
    );
  }

  // Hydrated respondent copy (jsname=EpCqVb) — accept / maxFiles / Max N MB.
  const hints = extractFileUploadHints(html);
  if (hints.length) {
    const fileQs = items.filter((q) => q.type === "file_upload");
    for (let i = 0; i < fileQs.length; i += 1) {
      const hint = hints[Math.min(i, hints.length - 1)]!;
      const q = fileQs[i]!;
      const merged = applyFileUploadHint(q.accept, hint);
      q.accept = merged.accept;
      q.maxFiles = merged.maxFiles;
      q.maxBytes = merged.maxBytes;
      q.fileHint = merged.fileHint;
    }
  }

  flags.hasFileUpload = items.some((q) => q.type === "file_upload");
  if (flags.hasFileUpload) {
    notes.push(
      "File upload question detected — Google requires sign-in. Prefer `action: file` with source.type local|gdrive|remote; Drive UI needs --headed assist (headless never pauses).",
    );
    const rich = items.filter(
      (q) =>
        q.type === "file_upload" &&
        (q.accept.length > 0 || q.maxFiles != null || q.maxBytes != null),
    );
    if (rich.length) {
      for (const q of rich) {
        const bits = [
          q.accept.length ? `accept=[${q.accept.join(",")}]` : null,
          q.maxFiles != null ? `maxFiles=${q.maxFiles}` : null,
          q.maxBytes != null
            ? `maxBytes=${q.maxBytes} (per file)`
            : null,
        ].filter(Boolean);
        notes.push(`File upload "${q.title}" · ${bits.join(" · ")}`);
      }
    } else {
      notes.push(
        formPageCount(items) > 1
          ? "File accept / size limits often missing on multi-page forms until the file page is hydrated — set accept/maxBytes in YAML, or sync: gform verify <form> --check -A"
          : "File accept / size limits need a hydrated page (gform inspect --auth). Static FB often omits them — sync with gform verify <form> --check -A when live hints exist.",
      );
    }
  }

  if (flags.invisibleCaptchaOnSubmit === true) {
    notes.push("Invisible captcha flag is on — submit may be challenged.");
  }
  if (flags.looksBotCheck) {
    notes.push(
      "Google bot-check / unusual-traffic page detected — solve CAPTCHA headed with assist (no bypass).",
    );
  }
  if (flags.looksClosed) notes.push("Form appears closed / not accepting responses.");
  if (flags.looksLoginWall) notes.push("Login/permission wall detected.");
  if (flags.looksAlreadyResponded) notes.push("Already-responded page detected.");

  if (flags.collectEmail) {
    const mode =
      flags.collectEmailMode === 2
        ? "verified Google email"
        : flags.collectEmailMode === 3
          ? "responder-typed email"
          : "email collection";
    notes.push(
      `Collects respondent email (${mode}) — use --auth (or --strict to hard-fail without it).`,
    );
  }

  if (unknownTypeCodes.length) {
    notes.push(
      `Unknown question type code(s): ${unknownTypeCodes.join(", ")} — treated as answerable until mapped.`,
    );
  }

  const branched = items.filter((q) => Object.keys(q.branches).length > 0);
  if (branched.length) {
    notes.push(
      `Go-to-section branching on ${branched.length} question(s) — recorded on the model; fill still follows YAML next/submit order.`,
    );
  }

  notes.push(
    "Limit-to-1 / org-restrict are not always public named flags; detect via login wall or signed-in already-responded.",
  );

  return {
    url,
    formId,
    title,
    description,
    items,
    flags,
    notes,
    unknownTypeCodes,
  };
}
