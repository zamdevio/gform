import { input, select, confirm } from "@inquirer/prompts";
import type { Step } from "@zamdevio/gform-core";
import { logger } from "../shared/logger/index.js";
import { isPromptCancel } from "./cancel.js";
import {  } from "@zamdevio/gform-core";

export async function editStringPool(
  pool: string[] | undefined,
  label: string,
): Promise<string[] | undefined> {
  let current = [...(pool ?? [])];

  while (true) {
    const action = await select({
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

    if (action === "done") break;

    if (action === "view") {
      if (!current.length) console.log("  (empty)");
      else current.forEach((v, i) => console.log(`  ${i + 1}. ${v}`));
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
  }

  return current.length ? current : undefined;
}

export async function editCheckboxPools(
  pools: string[][] | undefined,
): Promise<string[][] | undefined> {
  let current = pools ? pools.map((p) => [...p]) : [];

  while (true) {
    const action = await select({
      message: `Checkbox pools (${current.length} sets)`,
      choices: [
        { name: "View", value: "view" },
        { name: "Add set (comma-separated)", value: "add" },
        { name: "Delete set", value: "delete" },
        { name: "Clear all", value: "clear" },
        { name: "Done", value: "done" },
      ],
    });

    if (action === "done") break;
    if (action === "view") {
      if (!current.length) console.log("  (empty)");
      else
        current.forEach((set, i) =>
          console.log(`  ${i + 1}. [${set.join(", ")}]`),
        );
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
