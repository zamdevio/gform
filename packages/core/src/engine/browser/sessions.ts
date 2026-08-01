import type { BrowserSession } from "../../types/browser/index.js";

const live = new Set<BrowserSession>();

export function trackSession(session: BrowserSession): BrowserSession {
  live.add(session);
  return session;
}

export function untrackSession(session: BrowserSession): void {
  live.delete(session);
}

export async function closeAllTrackedSessions(): Promise<void> {
  const batch = [...live];
  live.clear();
  await Promise.all(
    batch.map(async (session) => {
      await session.context.close().catch(() => undefined);
      await session.browser.close().catch(() => undefined);
    }),
  );
}

export function trackedSessionCount(): number {
  return live.size;
}
