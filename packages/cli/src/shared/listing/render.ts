import { getCliRunOptions } from "../run-options.js";
import { canPrintPrimary } from "../logger/policy.js";
import type { CliRunOptions } from "../../types/run/index.js";
import type { ListSlice } from "../../types/listing/index.js";
import {
  formatBullet,
  formatBulletDetail,
  formatFooter,
  formatMetaRow,
  formatMoreHidden,
  formatSection,
  formatSummary,
} from "./format.js";

function allowPrimary(run?: CliRunOptions): boolean {
  return canPrintPrimary(run ?? getCliRunOptions());
}

/** Primary payload helpers — quiet-safe, never tagged as [info]. */
export const listing = {
  blank(run?: CliRunOptions): void {
    if (!allowPrimary(run)) return;
    console.log("");
  },

  meta(rows: Record<string, string | undefined | null>, run?: CliRunOptions): void {
    if (!allowPrimary(run)) return;
    for (const [key, value] of Object.entries(rows)) {
      if (value == null || value === "") continue;
      console.log(formatMetaRow(key, value));
    }
  },

  section(title: string, run?: CliRunOptions): void {
    if (!allowPrimary(run)) return;
    console.log(formatSection(title));
  },

  bullet(body: string, run?: CliRunOptions): void {
    if (!allowPrimary(run)) return;
    console.log(formatBullet(body));
  },

  detail(body: string, run?: CliRunOptions): void {
    if (!allowPrimary(run)) return;
    console.log(formatBulletDetail(body));
  },

  moreHidden(slice: ListSlice<unknown>, run?: CliRunOptions): void {
    if (!allowPrimary(run) || !slice.truncated) return;
    console.log(formatMoreHidden(slice.hidden, slice.total));
  },

  summary(text: string, run?: CliRunOptions): void {
    if (!allowPrimary(run)) return;
    console.log(formatSummary(text));
  },

  footer(
    command: string,
    status: "ok" | "fail" | "error",
    durationMs?: number,
    run?: CliRunOptions,
  ): void {
    if (!allowPrimary(run)) return;
    console.log("");
    console.log(formatFooter(command, status, durationMs));
  },
};
