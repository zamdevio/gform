import type { LookupOptions } from "@zamdevio/gform-core";
import { ensureGformLayout } from "@zamdevio/gform-core";

/** Preprocessed argv snapshot so `argvHas('--long')` sees expanded shorts. */
let argvSnapshot: string[] | null = null;

export function setArgvSnapshot(argv: string[]): void {
  argvSnapshot = argv;
}

export function lookupFromOpts(opts: { formsDir?: string }): LookupOptions {
  return { formsDir: opts.formsDir };
}

export function argvHas(flag: string): boolean {
  const source = argvSnapshot ?? process.argv;
  const joined = ` ${source.join(" ")} `;
  return joined.includes(` ${flag} `) || joined.includes(` ${flag}=`);
}

export function bootstrap(): void {
  ensureGformLayout();
}
