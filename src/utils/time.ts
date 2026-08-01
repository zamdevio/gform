/** Local wall-clock timestamps (with offset), not UTC. */

function pad(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}

/** e.g. 2026-08-02T02:35:01.234+08:00 */
export function localIso(d = new Date()): string {
  const offMin = -d.getTimezoneOffset();
  const sign = offMin >= 0 ? "+" : "-";
  const abs = Math.abs(offMin);
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

/** Filesystem-safe local stamp for run/batch ids. */
export function localStamp(d = new Date()): string {
  return localIso(d).replace(/[:.]/g, "-");
}
