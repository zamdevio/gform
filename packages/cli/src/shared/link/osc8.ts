/**
 * OSC-8 hyperlink support detection.
 * Conservative: only known-good terminals (or FORCE_HYPERLINK), never CI / non-TTY / NO_COLOR.
 */

function truthyEnv(v: string | undefined): boolean {
  if (v === undefined) return false;
  const x = v.trim().toLowerCase();
  return x === "1" || x === "true" || x === "yes";
}

function parseVteVersion(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : null;
}

/** Known terminals that render OSC-8 as clickable links. */
function knownOsc8Terminal(env: NodeJS.ProcessEnv): boolean {
  if (env.WT_SESSION) return true;
  if (env.TERM_PROGRAM === "iTerm.app") return true;
  if (env.TERM_PROGRAM === "WezTerm") return true;
  if (env.TERM_PROGRAM === "vscode") return true;
  if (env.TERM_PROGRAM === "Hyper") return true;
  if (env.TERM_PROGRAM === "ghostty") return true;
  if (env.TERM === "xterm-kitty" || env.KITTY_WINDOW_ID) return true;
  if (env.TERMINAL_EMULATOR === "JetBrains-JediTerm") return true;
  // VTE 0.50+ (GNOME Terminal, Tilix, …) — version is like 6203 for 0.62.3
  const vte = parseVteVersion(env.VTE_VERSION);
  if (vte != null && vte >= 5000) return true;
  return false;
}

/**
 * Whether to emit OSC-8 sequences on `stream`.
 * Override with `FORCE_HYPERLINK=1|0`. Off under `NO_COLOR`, CI, or non-TTY.
 */
export function supportsOsc8(
  stream: NodeJS.WriteStream | null | undefined = process.stdout,
): boolean {
  const env = process.env;
  if ("FORCE_HYPERLINK" in env) {
    return truthyEnv(env.FORCE_HYPERLINK) || env.FORCE_HYPERLINK === "";
  }
  if (env.NO_COLOR || env.FORCE_COLOR === "0") return false;
  if (truthyEnv(env.CI) || truthyEnv(env.GITHUB_ACTIONS)) return false;
  if (!stream || !stream.isTTY) return false;
  return knownOsc8Terminal(env);
}

/**
 * Wrap `text` in an OSC-8 hyperlink to `url`.
 * When disabled / unsupported, returns `text` unchanged (plain label).
 */
export function hyperlink(
  text: string,
  url: string,
  opts?: { enabled?: boolean },
): string {
  const enabled = opts?.enabled ?? supportsOsc8();
  if (!enabled || !url) return text;
  // OSC 8 ; params ; uri ST/BEL  text  OSC 8 ; ; ST/BEL
  return `\u001b]8;;${url}\u0007${text}\u001b]8;;\u0007`;
}
