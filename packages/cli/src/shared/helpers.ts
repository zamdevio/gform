import type { LookupOptions } from "@gform/core";
import { ensureGformLayout } from "@gform/core";

export function lookupFromOpts(opts: { formsDir?: string }): LookupOptions {
  return { formsDir: opts.formsDir };
}

export function argvHas(flag: string): boolean {
  const joined = ` ${process.argv.join(" ")} `;
  return joined.includes(` ${flag} `) || joined.includes(` ${flag}=`);
}

export function bootstrap(): void {
  ensureGformLayout();
}
