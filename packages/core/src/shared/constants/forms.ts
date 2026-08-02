/** Form names that collide with `gform run` subcommands / aliases. */
export const RESERVED_FORM_NAMES = [
  "list",
  "ls",
  "show",
  "sh",
  "last",
] as const;

export function isReservedFormName(name: string): boolean {
  const bare = name
    .trim()
    .replace(/\.(ya?ml)$/i, "")
    .toLowerCase();
  return (RESERVED_FORM_NAMES as readonly string[]).includes(bare);
}
