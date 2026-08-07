import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { historyFile, ensureGformLayout, getGformHome } from "../../paths/home.js";
import type { HistoryRecord } from "../../types/artifacts/index.js";
import { getActiveWriteWatch } from "./guard.js";

export function readHistory(home = getGformHome()): HistoryRecord[] {
  ensureGformLayout(home);
  const file = historyFile(home);
  if (!existsSync(file)) return [];
  const lines = readFileSync(file, "utf8").split("\n").filter(Boolean);
  const out: HistoryRecord[] = [];
  for (const line of lines) {
    try {
      out.push(JSON.parse(line) as HistoryRecord);
    } catch {
      // skip corrupt
    }
  }
  return out;
}

export function hasSuccessfulFingerprint(
  fingerprint: string,
  home = getGformHome(),
): boolean {
  return readHistory(home).some(
    (row) => row.fingerprint === fingerprint && row.status === "success",
  );
}

export function appendHistory(record: HistoryRecord, home = getGformHome()): void {
  ensureGformLayout(home);
  const file = historyFile(home);
  mkdirSync(dirname(file), { recursive: true });
  const watch = getActiveWriteWatch();
  watch?.warnIfMutated(file, "history.jsonl");
  appendFileSync(file, `${JSON.stringify(record)}\n`, "utf8");
  watch?.note(file);
}

export function parseDelayMs(value: string | undefined): number {
  if (!value) return 0;
  const trimmed = value.trim().toLowerCase();
  const match = trimmed.match(/^(\d+(?:\.\d+)?)(ms|s|m)?$/);
  if (!match) {
    throw new Error(
      `Invalid --delay "${value}". Use 500ms, 2s, or 1m (bare number = seconds, e.g. 2 → 2s).`,
    );
  }
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(
      `Invalid --delay "${value}". Use 500ms, 2s, or 1m (bare number = seconds, e.g. 2 → 2s).`,
    );
  }
  const unit = match[2] ?? "s";
  if (unit === "ms") return Math.round(amount);
  if (unit === "m") return Math.round(amount * 60_000);
  return Math.round(amount * 1000);
}

export async function sleep(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

export async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const limit = Math.max(1, concurrency);
  const results: R[] = new Array(items.length);
  let next = 0;

  async function runWorker(): Promise<void> {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]!, index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => runWorker()),
  );
  return results;
}

export function rewriteHistory(
  records: HistoryRecord[],
  home = getGformHome(),
): void {
  ensureGformLayout(home);
  writeFileSync(
    historyFile(home),
    records.map((r) => JSON.stringify(r)).join("\n") + (records.length ? "\n" : ""),
    "utf8",
  );
}
