import { input, select, number, confirm, checkbox } from "../shared/prompt.js";
import type { Step } from "@zamdevio/gform-core";
import { FILES_LIBRARY_PREFIX, stepSummary } from "@zamdevio/gform-core";
import { logger } from "../shared/logger/index.js";
import { reclaimStdoutLines } from "../shared/progress/cursor.js";
import { editCheckboxPools, editStringPool, syncPoolWithValue } from "./pools.js";
import { promptFilesLibraryPath } from "./files.js";
import { isPromptCancel, rethrowEditAbort } from "./cancel.js";
const ACTIONS = [
  "text",
  "radio",
  "checkbox",
  "select",
  "file",
  "next",
  "back",
  "submit",
  "wait",
  "pause",
] as const;

type ActionKind = (typeof ACTIONS)[number];

type FileSourceKind = "files" | "local" | "gdrive" | "remote" | "assist";

async function promptFileSourceFields(
  from: Partial<Extract<Step, { action: "file" }>> | Step,
): Promise<
  Pick<
    Extract<Step, { action: "file" }>,
    "source" | "accept" | "maxBytes" | "pool" | "urls"
  >
> {
  const existing =
    "action" in from && from.action === "file"
      ? (from as Extract<Step, { action: "file" }>)
      : undefined;

  const existingLocal =
    existing?.source?.type === "local" ? existing.source.path.trim() : "";
  const looksLikeFilesRef = existingLocal
    .toLowerCase()
    .startsWith(FILES_LIBRARY_PREFIX);

  let defaultKind: FileSourceKind = "assist";
  if (existing?.source?.type === "local") {
    defaultKind = looksLikeFilesRef ? "files" : "local";
  } else if (existing?.source?.type === "gdrive") defaultKind = "gdrive";
  else if (existing?.source?.type === "remote") defaultKind = "remote";

  const kind = (await select({
    message: "File source (auto-upload vs assist)",
    choices: [
      {
        name: `gform files — ${FILES_LIBRARY_PREFIX}<name> under $GFORM_HOME/files`,
        value: "files" as const,
      },
      {
        name: "local — cwd / absolute path",
        value: "local" as const,
      },
      {
        name: "gdrive — Drive file id and/or share link",
        value: "gdrive" as const,
      },
      { name: "remote — https URL (cached)", value: "remote" as const },
      {
        name: "assist-only — human uploads in headed browser",
        value: "assist" as const,
      },
    ],
    default: defaultKind,
  })) as FileSourceKind;

  let source: Extract<Step, { action: "file" }>["source"];
  if (kind === "files") {
    const path = await promptFilesLibraryPath(existingLocal || undefined);
    source = { type: "local", path };
  } else if (kind === "local") {
    const path = await input({
      message: `Local path (${FILES_LIBRARY_PREFIX}<name>, relative, or absolute)`,
      default: existingLocal || `./path/to/<file>`,
    });
    source = {
      type: "local",
      path: path.trim() || `./path/to/<file>`,
    };
  } else if (kind === "gdrive") {
    const idDefault =
      existing?.source?.type === "gdrive" ? (existing.source.id ?? "") : "";
    const linkDefault =
      existing?.source?.type === "gdrive" ? (existing.source.link ?? "") : "";
    const id = await input({
      message: "Drive file id (empty if you only have a link)",
      default: idDefault,
    });
    const link = await input({
      message: "Drive share/open link (empty if you set id)",
      default: linkDefault,
    });
    source = {
      type: "gdrive",
      id: id.trim() || undefined,
      link: link.trim() || undefined,
    };
  } else if (kind === "remote") {
    const urlDefault =
      existing?.source?.type === "remote" ? existing.source.url : "";
    const url = await input({
      message: "Remote https URL",
      default: urlDefault || "https://example.com/<file>",
    });
    source = { type: "remote", url: url.trim() };
  }

  const acceptRaw = await input({
    message:
      "Accept (comma-separated: pdf,image,.png — empty = any/live; sync: verify --check -A)",
    default: existing?.accept?.join(",") ?? "",
  });
  const accept = acceptRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const maxRaw = await input({
    message: "maxBytes (empty = no size gate)",
    default: existing?.maxBytes != null ? String(existing.maxBytes) : "",
  });
  const maxBytes = maxRaw.trim() ? Number(maxRaw.trim()) : undefined;

  return {
    source,
    accept: accept.length ? accept : undefined,
    maxBytes:
      maxBytes != null && Number.isFinite(maxBytes) && maxBytes > 0
        ? Math.floor(maxBytes)
        : undefined,
    pool: existing?.pool,
    urls: existing?.urls,
  };
}

export async function createStep(defaultAction?: ActionKind): Promise<Step> {
  const action = (await select({
    message: "Step action",
    choices: ACTIONS.map((a) => ({ name: a, value: a })),
    default: defaultAction ?? "text",
  })) as ActionKind;

  return migrateAction({ action: "text", question: "Untitled", value: "" }, action);
}

export async function migrateAction(from: Step, to: ActionKind): Promise<Step> {
  const note = "note" in from ? from.note : undefined;
  const question =
    "question" in from && typeof from.question === "string"
      ? from.question
      : "Untitled";

  switch (to) {
    case "text":
      return {
        action: "text",
        question: await input({ message: "Question", default: question }),
        value:
          "value" in from && typeof from.value === "string"
            ? from.value
            : await input({ message: "Value", default: "" }),
        pool: "pool" in from ? from.pool : undefined,
        note,
      };
    case "radio":
    case "select":
      return {
        action: to,
        question: await input({ message: "Question", default: question }),
        value:
          "value" in from && typeof from.value === "string" && from.value
            ? from.value
            : await input({ message: "Value", default: "Option" }),
        pool: "pool" in from ? from.pool : undefined,
        note,
      };
    case "checkbox":
      return {
        action: "checkbox",
        question: await input({ message: "Question", default: question }),
        values:
          "values" in from && Array.isArray(from.values)
            ? from.values
            : (
                await input({
                  message: "Values (comma-separated)",
                  default: "value" in from ? String(from.value) : "Option",
                })
              )
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
        pools: "pools" in from ? from.pools : undefined,
        note,
      };
    case "wait":
      return {
        action: "wait",
        ms:
          "ms" in from && typeof from.ms === "number"
            ? from.ms
            : ((await number({ message: "Wait ms", default: 1000 })) ?? 1000),
        note,
      };
    case "file": {
      return {
        action: "file",
        question: await input({ message: "Question", default: question }),
        ...(await promptFileSourceFields(from)),
        note,
      };
    }
    case "next":
    case "back":
    case "submit":
    case "pause":
      return { action: to, note };
  }
}

export async function editOneStep(step: Step, index: number): Promise<Step> {
  let current = { ...step };

  while (true) {
    let choice: string;
    try {
      choice = await select({
        message: `Edit step ${stepSummary(current, index)}`,
        choices: [
          { name: "Change action type", value: "action" },
          ...( "question" in current
            ? [{ name: "Edit question", value: "question" as const }]
            : []),
          ...(current.action === "text" ||
          current.action === "radio" ||
          current.action === "select"
            ? [
                { name: "Edit value", value: "value" as const },
                { name: "Edit pool", value: "pool" as const },
              ]
            : []),
          ...(current.action === "checkbox"
            ? [
                { name: "Edit values", value: "values" as const },
                { name: "Edit pools", value: "pools" as const },
              ]
            : []),
          ...(current.action === "wait"
            ? [{ name: "Edit wait ms", value: "ms" as const }]
            : []),
          ...(current.action === "file"
            ? [
                {
                  name: "Edit source (files|local|gdrive|remote|assist)",
                  value: "source" as const,
                },
                { name: "Edit accept", value: "accept" as const },
                { name: "Edit maxBytes", value: "maxBytes" as const },
                { name: "Edit path pool", value: "pool" as const },
              ]
            : []),
          { name: "Done", value: "done" },
        ],
      });
    } catch (error) {
      // Esc on step editor ≡ Done
      if (isPromptCancel(error)) return syncPoolWithValue(current);
      rethrowEditAbort(error);
    }

    if (choice === "done") return syncPoolWithValue(current);

    try {
      if (choice === "action") {
        const next = (await select({
          message: "New action",
          choices: ACTIONS.map((a) => ({ name: a, value: a })),
          default: current.action,
        })) as ActionKind;
        current = await migrateAction(current, next);
        continue;
      }

      if (choice === "question" && "question" in current) {
        current = {
          ...current,
          question: await input({
            message: "Question",
            default: current.question,
          }),
        } as Step;
        continue;
      }

      if (
        choice === "value" &&
        (current.action === "text" ||
          current.action === "radio" ||
          current.action === "select")
      ) {
        const value = await input({ message: "Value", default: current.value });
        current = syncPoolWithValue({ ...current, value });
        continue;
      }

      if (
        choice === "pool" &&
        (current.action === "text" ||
          current.action === "radio" ||
          current.action === "select")
      ) {
        const pool = await editStringPool(current.pool, "Pool");
        current = { ...current, pool };
        continue;
      }

      if (choice === "values" && current.action === "checkbox") {
        const raw = await input({
          message: "Values (comma-separated)",
          default: current.values.join(", "),
        });
        current = {
          ...current,
          values: raw
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        };
        continue;
      }

      if (choice === "pools" && current.action === "checkbox") {
        current = {
          ...current,
          pools: await editCheckboxPools(current.pools),
        };
        continue;
      }

      if (choice === "ms" && current.action === "wait") {
        current = {
          ...current,
          ms: (await number({ message: "Wait ms", default: current.ms })) ?? current.ms,
        };
        continue;
      }

      if (choice === "source" && current.action === "file") {
        current = { ...current, ...(await promptFileSourceFields(current)) };
        continue;
      }

      if (choice === "accept" && current.action === "file") {
        const raw = await input({
          message:
            "Accept (comma-separated — empty = any/live; sync: verify --check -A)",
          default: current.accept?.join(",") ?? "",
        });
        const accept = raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        current = { ...current, accept: accept.length ? accept : undefined };
        continue;
      }

      if (choice === "maxBytes" && current.action === "file") {
        const raw = await input({
          message: "maxBytes (empty = none)",
          default: current.maxBytes != null ? String(current.maxBytes) : "",
        });
        const n = raw.trim() ? Number(raw.trim()) : undefined;
        current = {
          ...current,
          maxBytes:
            n != null && Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined,
        };
        continue;
      }

      if (choice === "pool" && current.action === "file") {
        const pool = await editStringPool(current.pool, "Path pool (files:<name> or paths)");
        current = {
          ...current,
          pool,
          source: pool?.length
            ? undefined
            : current.source,
        };
        continue;
      }
    } catch (error) {
      if (isPromptCancel(error)) continue;
      rethrowEditAbort(error);
    }
  }
}

export async function stepsMenu(steps: Step[]): Promise<Step[]> {
  let current = [...steps];

  while (true) {
    // "Steps:" + one row per step — reclaim (ANSI DL) after the select returns
    const listingLines = 1 + current.length;
    console.log("Steps:");
    current.forEach((s, i) => console.log(`  ${stepSummary(s, i)}`));

    let action: string;
    try {
      action = await select({
        message: "Steps",
        choices: [
          { name: "Edit one step", value: "edit" },
          { name: "Insert step", value: "insert" },
          { name: "Delete step", value: "delete" },
          { name: "Reorder (move)", value: "move" },
          { name: "Bulk edit answers", value: "bulk" },
          { name: "Bulk: append to selected pools", value: "bulkPool" },
          { name: "Bulk: clear pools on selected", value: "clearPools" },
          { name: "Back", value: "back" },
        ],
      });
    } catch (error) {
      reclaimStdoutLines(listingLines);
      if (isPromptCancel(error)) return current;
      rethrowEditAbort(error);
    }

    reclaimStdoutLines(listingLines);

    if (action === "back") return current;

    try {
      if (action === "edit") {
        const idx = await select({
          message: "Which step?",
          choices: current.map((s, i) => ({
            name: stepSummary(s, i),
            value: i,
          })),
        });
        current[idx] = await editOneStep(current[idx]!, idx);
        continue;
      }

      if (action === "insert") {
        const where = await select({
          message: "Insert where?",
          choices: [
            { name: "At start", value: 0 },
            ...current.map((_, i) => ({
              name: `After ${i + 1}`,
              value: i + 1,
            })),
          ],
        });
        const step = await createStep();
        current.splice(where, 0, step);
        continue;
      }

      if (action === "delete") {
        if (current.length <= 1) {
          logger.warn("Need at least one step.");
          continue;
        }
        const idx = await select({
          message: "Delete which?",
          choices: current.map((s, i) => ({
            name: stepSummary(s, i),
            value: i,
          })),
        });
        if (await confirm({ message: `Delete step ${idx + 1}?`, default: false })) {
          current.splice(idx, 1);
        }
        continue;
      }

      if (action === "move") {
        const from = await select({
          message: "Move which?",
          choices: current.map((s, i) => ({ name: stepSummary(s, i), value: i })),
        });
        const to = await select({
          message: "Move to index (1-based position)",
          choices: current.map((_, i) => ({
            name: `Position ${i + 1}`,
            value: i,
          })),
        });
        const [item] = current.splice(from, 1);
        current.splice(to, 0, item!);
        continue;
      }

      if (action === "bulk") {
        const indexes = await checkbox({
          message: "Steps to set values",
          choices: current
            .map((s, i) => ({ s, i }))
            .filter(
              ({ s }) =>
                s.action === "text" ||
                s.action === "radio" ||
                s.action === "select" ||
                s.action === "checkbox",
            )
            .map(({ s, i }) => ({ name: stepSummary(s, i), value: i })),
        });
        for (const idx of indexes) {
          const s = current[idx]!;
          if (s.action === "checkbox") {
            const raw = await input({
              message: stepSummary(s, idx),
              default: s.values.join(", "),
            });
            current[idx] = {
              ...s,
              values: raw
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
            };
          } else if (
            s.action === "text" ||
            s.action === "radio" ||
            s.action === "select"
          ) {
            const value = await input({
              message: stepSummary(s, idx),
              default: s.value,
            });
            current[idx] = syncPoolWithValue({ ...s, value });
          }
        }
        continue;
      }

      if (action === "bulkPool") {
        const indexes = await checkbox({
          message: "Steps with pools to append",
          choices: current
            .map((s, i) => ({ s, i }))
            .filter(
              ({ s }) =>
                s.action === "text" || s.action === "radio" || s.action === "select",
            )
            .map(({ s, i }) => ({ name: stepSummary(s, i), value: i })),
        });
        const line = await input({ message: "Line to append to each pool" });
        if (!line.trim()) continue;
        for (const idx of indexes) {
          const s = current[idx]!;
          if (s.action === "text" || s.action === "radio" || s.action === "select") {
            const pool = [...(s.pool ?? [s.value]), line.trim()];
            current[idx] = { ...s, pool };
          }
        }
        continue;
      }

      if (action === "clearPools") {
        const indexes = await checkbox({
          message: "Clear pools on",
          choices: current
            .map((s, i) => ({ s, i }))
            .filter(
              ({ s }) =>
                (s.action === "text" ||
                  s.action === "radio" ||
                  s.action === "select") &&
                s.pool?.length,
            )
            .map(({ s, i }) => ({ name: stepSummary(s, i), value: i })),
        });
        for (const idx of indexes) {
          const s = current[idx]!;
          if (s.action === "text" || s.action === "radio" || s.action === "select") {
            current[idx] = { ...s, pool: undefined };
          }
        }
      }
    } catch (error) {
      // Esc on nested step prompts — stay in Steps (silent)
      if (isPromptCancel(error)) continue;
      rethrowEditAbort(error);
    }
  }
}
