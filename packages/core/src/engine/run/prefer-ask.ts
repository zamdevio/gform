import type {
  PreferAskHost,
  PreferAskRequest,
  PreferAskTextHost,
  PreferAskTextRequest,
} from "../../types/run/index.js";

/** Ask the host when `-pa` is on; otherwise return null (today’s path). */
export async function preferAskChoice<T extends string>(
  opts: { preferAsk?: boolean; onPreferAsk?: PreferAskHost },
  req: PreferAskRequest<T>,
): Promise<T | null> {
  if (!opts.preferAsk || !opts.onPreferAsk) return null;
  const picked = await opts.onPreferAsk(req);
  return (picked ?? null) as T | null;
}

/** Free-text follow-up when `-pa` rematch needs a path / url / id / bytes. */
export async function preferAskText(
  opts: { preferAsk?: boolean; onPreferAskText?: PreferAskTextHost },
  req: PreferAskTextRequest,
): Promise<string | null> {
  if (!opts.preferAsk || !opts.onPreferAskText) return null;
  const value = await opts.onPreferAskText(req);
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
