/** DNS / offline / TLS failures from `fetch` → clear message (never raw TypeError). */
export function networkErrorMessage(error: unknown, hostHint?: string): string {
  const err = error instanceof Error ? error : new Error(String(error));
  const cause =
    err.cause instanceof Error
      ? err.cause
      : err.cause != null
        ? new Error(String(err.cause))
        : null;
  const code =
    (cause && "code" in cause && typeof (cause as { code?: unknown }).code === "string"
      ? (cause as { code: string }).code
      : null) ??
    ("code" in err && typeof (err as { code?: unknown }).code === "string"
      ? (err as { code: string }).code
      : null);
  const host =
    hostHint ??
    (cause && "hostname" in cause && typeof (cause as { hostname?: unknown }).hostname === "string"
      ? (cause as { hostname: string }).hostname
      : undefined);

  if (
    code === "EAI_AGAIN" ||
    code === "ENOTFOUND" ||
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    code === "ENETUNREACH" ||
    /getaddrinfo|fetch failed|network/i.test(err.message) ||
    (cause && /getaddrinfo|fetch failed|network/i.test(cause.message))
  ) {
    const where = host ? ` (${host})` : "";
    return (
      `Network error${where}: cannot reach Google Forms` +
      (code ? ` [${code}]` : "") +
      ". Check DNS/VPN/internet, then retry."
    );
  }
  return cause ? `${err.message}: ${cause.message}` : err.message;
}
