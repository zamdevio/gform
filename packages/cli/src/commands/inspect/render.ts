import {
  hasImplicitFirstSection,
  pageNumberByItem,
  type FormInspection,
} from "@zamdevio/gform-core";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkUrl } from "../../shared/link/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";

function formatBytes(n: number): string {
  if (n >= 1024 * 1024 * 1024) {
    return `${(n / (1024 * 1024 * 1024)).toFixed(n % (1024 * 1024 * 1024) === 0 ? 0 : 1)} GB`;
  }
  if (n >= 1024 * 1024) {
    return `${(n / (1024 * 1024)).toFixed(n % (1024 * 1024 * 1024) === 0 ? 0 : 1)} MB`;
  }
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

function flagLine(
  label: string,
  value: boolean | null,
  kind: "ok" | "warn" | "err" | "dim",
): string {
  const text =
    value === null ? "unknown" : value ? "yes" : "no";
  const color =
    kind === "ok"
      ? style.ok
      : kind === "warn"
        ? style.warn
        : kind === "err"
          ? style.err
          : style.dim;
  return `${style.dim(label)} ${color(text)}`;
}

/** Human inspect output — listing style (host-owned). */
export function renderInspection(inspection: FormInspection, durationMs: number): void {
  const run = getCliRunOptions();
  const { flags } = inspection;

  listing.meta({
    title: inspection.title ?? "(unknown)",
    description: inspection.description || undefined,
    formId: inspection.formId ?? "(unknown)",
    url: linkUrl(inspection.url),
    questions: String(inspection.questionCount),
    pages:
      inspection.pageCount > 0 ? String(inspection.pageCount) : undefined,
    sections:
      inspection.sectionCount > 0
        ? String(inspection.sectionCount)
        : undefined,
    gate: inspection.fetch?.gate
      ? style.accent(inspection.fetch.gate)
      : undefined,
    auth: inspection.fetch
      ? inspection.fetch.usedAuth
        ? style.ok(inspection.fetch.authProfile ?? "yes")
        : style.dim("anonymous")
      : undefined,
  });

  listing.blank();
  listing.section("Flags");
  listing.bullet(
    flagLine("fillable", flags.fillable, flags.fillable ? "ok" : "warn"),
  );
  listing.bullet(
    flagLine("closed", flags.looksClosed, flags.looksClosed ? "err" : "ok"),
  );
  listing.bullet(
    flagLine(
      "loginWall",
      flags.looksLoginWall,
      flags.looksLoginWall ? "warn" : "ok",
    ),
  );
  listing.bullet(
    flagLine(
      "alreadyResponded",
      flags.looksAlreadyResponded,
      flags.looksAlreadyResponded ? "err" : "ok",
    ),
  );
  listing.bullet(
    flagLine(
      "fileUpload",
      flags.hasFileUpload,
      flags.hasFileUpload ? "warn" : "ok",
    ),
  );
  listing.bullet(
    flagLine(
      "collectEmail",
      flags.collectEmail,
      flags.collectEmail ? "warn" : "ok",
    ),
  );
  listing.bullet(
    flagLine(
      "invisibleCaptcha",
      flags.invisibleCaptchaOnSubmit,
      flags.invisibleCaptchaOnSubmit === true
        ? "warn"
        : flags.invisibleCaptchaOnSubmit === null
          ? "dim"
          : "ok",
    ),
  );

  const typeBits = Object.entries(inspection.typeCounts)
    .filter(([t]) => t !== "section")
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([t, n]) => `${t}=${n}`);
  if (typeBits.length || inspection.pageCount > 0) {
    listing.blank();
    listing.section("Types");
    if (inspection.pageCount > 0) {
      const breaks = inspection.typeCounts.section ?? 0;
      const chrome = [
        `pages=${inspection.pageCount}`,
        `section=${inspection.sectionCount}`,
        breaks > 0 && breaks !== inspection.sectionCount
          ? `breaks=${breaks}`
          : null,
        inspection.typeCounts.title != null
          ? `title=${inspection.typeCounts.title}`
          : null,
      ].filter(Boolean);
      listing.bullet(chrome.join(` ${style.dim("·")} `));
    }
    if (typeBits.length) {
      listing.bullet(typeBits.join(` ${style.dim("·")} `));
    }
  }

  if (inspection.notes.length) {
    listing.blank();
    listing.section("Notes");
    for (const note of inspection.notes) {
      listing.bullet(style.warn(note));
    }
  }

  if (
    inspection.fetch?.gate === "login_required" &&
    !inspection.fetch.usedAuth
  ) {
    listing.blank();
    listing.section("Next");
    listing.bullet(
      style.white(
        "Retry with auth: gform inspect <url> --auth   or   --profile work",
      ),
    );
    listing.bullet(
      style.dim(
        "Common causes: file-upload question, org-restricted form, collect-email verified mode",
      ),
    );
  }

  const questions = inspection.questions;
  if (questions.length) {
    listing.blank();
    listing.section("Questions");
    const slice = applyListPolicy(questions, listPolicyFromRun(run));
    const pageOf = pageNumberByItem(questions);
    const shownSet = new Set(slice.shown);
    const showImplicit =
      hasImplicitFirstSection(questions) && inspection.pageCount > 1;
    let paintedImplicit = false;

    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i]!;
      if (!shownSet.has(q)) continue;

      if (showImplicit && !paintedImplicit && pageOf[i] === 1) {
        listing.bullet(
          `${style.magenta(`[section 1/${inspection.pageCount}]`)} ${style.bold("Page 1")}`,
        );
        paintedImplicit = true;
      }

      if (q.type === "section") {
        const page = pageOf[i] ?? inspection.pageCount;
        listing.bullet(
          `${style.magenta(`[section ${page}/${inspection.pageCount}]`)} ${style.bold(q.title)}`,
        );
        if (q.description) listing.detail(style.dim(q.description));
        continue;
      }
      if (q.type === "title") {
        listing.bullet(`${style.dim("[title]")} ${style.bold(q.title)}`);
        if (q.description) listing.detail(style.dim(q.description));
        continue;
      }
      const req = q.required ? style.warn("required") : style.dim("optional");
      listing.bullet(
        `${style.accent(q.type)} ${style.dim("·")} ${req} ${style.dim("·")} ${style.white(q.title)}`,
      );
      if (q.description) listing.detail(style.dim(q.description));
      if (q.options.length) {
        listing.detail(q.options.join(` ${style.dim("·")} `));
      }
      if (q.type === "file_upload") {
        const bits = [
          q.accept.length
            ? `accept [${q.accept.join(", ")}]`
            : "accept (unknown — set YAML or hydrate with --auth)",
          q.maxFiles != null ? `maxFiles ${q.maxFiles}` : null,
          q.maxBytes != null
            ? `max ${formatBytes(q.maxBytes)} / file`
            : null,
        ].filter(Boolean);
        listing.detail(style.dim(bits.join(` ${style.dim("·")} `)));
        if (q.fileHint) {
          listing.detail(style.dim(q.fileHint));
        }
      }
      if (Object.keys(q.branches).length) {
        const bits = Object.entries(q.branches)
          .slice(0, 4)
          .map(([label, page]) => `${label}→§${page}`);
        listing.detail(
          style.dim(
            `branches ${bits.join(` ${style.dim("·")} `)}${
              Object.keys(q.branches).length > 4 ? "…" : ""
            }`,
          ),
        );
      }
      if (q.rows.length > 1) {
        listing.detail(
          style.dim(
            `${q.rows.length} rows` +
              (q.rows[0]?.label
                ? ` · ${q.rows
                    .slice(0, 3)
                    .map((r) => r.label ?? "?")
                    .join(", ")}${q.rows.length > 3 ? "…" : ""}`
                : ""),
          ),
        );
      }
    }
    listing.moreHidden(slice);
  }

  listing.footer("inspect", "ok", durationMs);
}
