export function stripHtml(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseFbPublicLoadData(html: string): unknown[] | null {
  const match = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*(\[.*?\]);\s*<\/script>/s);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]) as unknown[];
  } catch {
    return null;
  }
}

export function htmlDataAttr(
  html: string,
  name: string,
): string | null {
  const m = html.match(new RegExp(`${name}="([^"]*)"`, "i"));
  return m?.[1] ?? null;
}
