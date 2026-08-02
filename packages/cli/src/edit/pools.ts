import { input, select, confirm } from "../shared/prompt.js";
import type { Step } from "@zamdevio/gform-core";
import { logger } from "../shared/logger/index.js";
import { reclaimStdoutLines } from "../shared/progress/cursor.js";
import { isPromptCancel, rethrowEditAbort } from "./cancel.js";

export async function editStringPool(
  pool: string[] | undefined,
  label: string,
): Promise<string[] | undefined> {
  let current = [...(pool ?? [])];

  while (true) {
    let action: string;
    try {
      action = await select({
        message: `${label} (${current.length} items)`,
        choices: [
          { name: "View", value: "view" },
          { name: "Add item", value: "add" },
          { name: "Edit item", value: "edit" },
          { name: "Delete item", value: "delete" },
          { name: "Clear all", value: "clear" },
          { name: "Replace all (bulk lines)", value: "replace" },
          { name: "Done", value: "done" },
        ],
      });
    } catch (error) {
      // Esc on pool menu ≡ Done
      if (isPromptCancel(error)) break;
      rethrowEditAbort(error);
    }

    if (action === "done") break;

    try {
      if (action === "view") {
        const listingLines = current.length ? current.length : 1;
        if (!current.length) console.log("  (empty)");
        else current.forEach((v, i) => console.log(`  ${i + 1}. ${v}`));
        try {
          await select({
            message: `${label} · view`,
            choices: [{ name: "Back", value: "back" }],
          });
        } catch (error) {
          if (!isPromptCancel(error)) rethrowEditAbort(error);
        }
        reclaimStdoutLines(listingLines);
        continue;
      }

      if (action === "add") {
        const v = await input({ message: "New pool value" });
        if (v.trim()) current.push(v.trim());
        continue;
      }

      if (action === "edit") {
        if (!current.length) {
          logger.warn("Pool empty.");
          continue;
        }
        const idx = await select({
          message: "Edit which?",
          choices: current.map((v, i) => ({ name: `${i + 1}. ${v}`, value: i })),
        });
        const next = await input({ message: "New value", default: current[idx] });
        current[idx] = next;
        continue;
      }

      if (action === "delete") {
        if (!current.length) continue;
        const idx = await select({
          message: "Delete which?",
          choices: current.map((v, i) => ({ name: `${i + 1}. ${v}`, value: i })),
        });
        current.splice(idx, 1);
        continue;
      }

      if (action === "clear") {
        const ok = await confirm({ message: "Clear entire pool?", default: false });
        if (ok) current = [];
        continue;
      }

      if (action === "replace") {
        const raw = await input({
          message: "Paste values separated by | (pipe)",
          default: current.join(" | "),
        });
        current = raw
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);
      }
    } catch (error) {
      if (isPromptCancel(error)) continue;
      rethrowEditAbort(error);
    }
  }

  return current.length ? current : undefined;
}

export async function editCheckboxPools(
  pools: string[][] | undefined,
): Promise<string[][] | undefined> {
  let current = pools ? pools.map((p) => [...p]) : [];

  while (true) {
    let action: string;
    try {
      action = await select({
        message: `Checkbox pools (${current.length} sets)`,
        choices: [
          { name: "View", value: "view" },
          { name: "Add set (comma-separated)", value: "add" },
          { name: "Delete set", value: "delete" },
          { name: "Clear all", value: "clear" },
          { name: "Done", value: "done" },
        ],
      });
    } catch (error) {
      if (isPromptCancel(error)) break;
      rethrowEditAbort(error);
    }

    if (action === "done") break;

    try {
      if (action === "view") {
        const listingLines = current.length ? current.length : 1;
        if (!current.length) console.log("  (empty)");
        else
          current.forEach((set, i) =>
            console.log(`  ${i + 1}. [${set.join(", ")}]`),
          );
        try {
          await select({
            message: "Checkbox pools · view",
            choices: [{ name: "Back", value: "back" }],
          });
        } catch (error) {
          if (!isPromptCancel(error)) rethrowEditAbort(error);
        }
        reclaimStdoutLines(listingLines);
        continue;
      }
      if (action === "add") {
        const raw = await input({ message: "Values (comma-separated)" });
        const set = raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (set.length) current.push(set);
        continue;
      }
      if (action === "delete" && current.length) {
        const idx = await select({
          message: "Delete which set?",
          choices: current.map((set, i) => ({
            name: `${i + 1}. [${set.join(", ")}]`,
            value: i,
          })),
        });
        current.splice(idx, 1);
        continue;
      }
      if (action === "clear") {
        if (await confirm({ message: "Clear all pools?", default: false })) {
          current = [];
        }
      }
    } catch (error) {
      if (isPromptCancel(error)) continue;
      rethrowEditAbort(error);
    }
  }

  return current.length ? current : undefined;
}

/** Sync pool[0] with primary value when both exist. */
export function syncPoolWithValue(step: Step): Step {
  if (
    (step.action === "text" || step.action === "radio" || step.action === "select") &&
    step.pool?.length
  ) {
    const rest = step.pool.filter((v) => v !== step.value);
    return { ...step, pool: [step.value, ...rest] };
  }
  return step;
}
