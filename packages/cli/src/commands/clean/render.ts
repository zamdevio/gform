import type { CleanPreview } from "@zamdevio/gform-core";
import type { CleanScope } from "../../types/clean/index.js";
import { applyListPolicy, listing } from "../../shared/listing/index.js";
import { linkPath } from "../../shared/link/index.js";
import { getCliRunOptions, listPolicyFromRun } from "../../shared/run-options.js";
import { style } from "../../shared/style.js";

function statusStyle(status: string): string {
  if (status === "success" || status === "finished") return style.ok(status);
  if (status === "failed") return style.err(status);
  if (status === "cancelled" || status === "skipped" || status === "running") {
    return style.warn(status);
  }
  return style.white(status);
}

/** Rich dry-run listing of what a clean scope would remove (no footer — caller owns it). */
export function renderCleanPreview(
  scope: CleanScope,
  preview: CleanPreview,
  opts?: { olderThanDays?: number },
): void {
  const run = getCliRunOptions();

  listing.meta({
    home: linkPath(preview.home),
    scope,
    olderThan:
      opts?.olderThanDays != null ? `${opts.olderThanDays}d` : undefined,
    artifacts: String(preview.artifacts.length),
    history: String(preview.historyLines),
    auth: preview.authExists
      ? `${preview.authProfiles.length} profile(s)`
      : "none",
  });

  if (scope === "artifacts" || scope === "all") {
    listing.blank();
    listing.section("Artifacts");
    if (!preview.artifacts.length) {
      listing.bullet(style.dim("(none)"));
    } else {
      const slice = applyListPolicy(preview.artifacts, listPolicyFromRun(run));
      for (const a of slice.shown) {
        const bits = [
          style.dim(a.kind),
          `form=${style.white(a.form ?? "?")}`,
          a.policy ? `policy=${style.accent(a.policy)}` : null,
          a.status ? `status=${statusStyle(a.status)}` : null,
          a.submit ? `submit=${a.submit}` : null,
        ].filter(Boolean);
        listing.bullet(style.bold(a.id));
        listing.detail(bits.join(` ${style.dim("·")} `));
      }
      listing.moreHidden(slice);
    }
  }

  if (scope === "history" || scope === "all") {
    listing.blank();
    listing.section("History");
    if (!preview.historyLines) {
      listing.bullet(style.dim("(empty)"));
    } else {
      listing.bullet(
        `${style.white(String(preview.historyLines))} line(s) in history.jsonl`,
      );
      if (preview.historySample.length) {
        listing.detail(style.dim("recent (newest first)"));
        const slice = applyListPolicy(
          preview.historySample,
          listPolicyFromRun(run),
        );
        for (const h of slice.shown) {
          listing.bullet(
            [
              style.white(h.form),
              statusStyle(h.status),
              h.policy ? style.accent(h.policy) : null,
              style.dim(h.ts),
            ]
              .filter(Boolean)
              .join(` ${style.dim("·")} `),
          );
        }
        listing.moreHidden(slice);
      }
    }
  }

  if (scope === "auth" || scope === "all") {
    listing.blank();
    listing.section("Auth profiles");
    if (!preview.authProfiles.length) {
      listing.bullet(style.dim("(none)"));
    } else {
      for (const name of preview.authProfiles) {
        listing.bullet(style.bold(name));
      }
    }
  }

  listing.blank();
  listing.summary(
    scope === "all"
      ? "Would remove artifacts + history + auth profiles (forms untouched)"
      : `Would remove ${scope} (forms untouched — use gform delete)`,
  );
}
