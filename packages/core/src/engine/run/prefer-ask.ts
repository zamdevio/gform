import type {
  PreferAskHost,
  PreferAskRequest,
} from "../../types/run/index.js";

/** Ask the host when `-pa` is on; otherwise return null (today’s path). */
export async function preferAskChoice<T extends string>(
  opts: { preferAsk?: boolean; onPreferAsk?: PreferAskHost },
  req: PreferAskRequest<T>,
): Promise<T | null> {
  if (!opts.preferAsk || !opts.onPreferAsk) return null;
  const picked = await opts.onPreferAsk(req);
  return picked ?? null;
}
