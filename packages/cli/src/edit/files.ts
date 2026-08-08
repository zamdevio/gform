import {
  FILES_LIBRARY_PREFIX,
  listFilesLibrary,
  type FilesLibraryEntry,
} from "@zamdevio/gform-core";
import { input, select } from "../shared/prompt.js";
import { logger } from "../shared/logger/index.js";
import { style } from "../shared/style.js";

function formatBytes(n: number): string {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}K`;
  return `${(n / (1024 * 1024)).toFixed(1)}M`;
}

/** Prompt for a `files:<name>` ref, or typed path when the library is empty. */
export async function promptFilesLibraryPath(
  current?: string,
): Promise<string> {
  const rows = listFilesLibrary();
  if (!rows.length) {
    logger.tip(
      `Files library empty — add one first: gform files add ./path/to/<file>`,
    );
    const typed = await input({
      message: `Path (${FILES_LIBRARY_PREFIX}<name>, relative, or absolute)`,
      default: current?.trim() || `${FILES_LIBRARY_PREFIX}<name>`,
    });
    return typed.trim() || `${FILES_LIBRARY_PREFIX}<name>`;
  }

  const currentName = current?.trim().toLowerCase().startsWith(FILES_LIBRARY_PREFIX)
    ? current.trim().slice(FILES_LIBRARY_PREFIX.length)
    : undefined;

  const pick = (await select({
    message: "gform files library",
    choices: [
      ...rows.map((row: FilesLibraryEntry) => ({
        name: `${row.name}  ${style.dim(formatBytes(row.bytes))}`,
        value: row.name,
      })),
      {
        name: style.dim("Type a path / files:<name> instead…"),
        value: "__typed__",
      },
    ],
    default:
      currentName && rows.some((r) => r.name === currentName)
        ? currentName
        : rows[0]!.name,
  })) as string;

  if (pick === "__typed__") {
    const typed = await input({
      message: `Path (${FILES_LIBRARY_PREFIX}<name>, relative, or absolute)`,
      default: current?.trim() || `${FILES_LIBRARY_PREFIX}${rows[0]!.name}`,
    });
    return typed.trim() || `${FILES_LIBRARY_PREFIX}${rows[0]!.name}`;
  }

  return `${FILES_LIBRARY_PREFIX}${pick}`;
}
