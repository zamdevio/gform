/** Force English UI on Google Forms / Docs URLs. */
export function withEnglishUi(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set("hl", "en");
  return parsed.toString();
}
