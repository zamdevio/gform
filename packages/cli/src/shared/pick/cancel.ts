/** Soft cancel from a TTY pick (Esc) — commands/runCli finish with fail footer. */
export class PickCancelled extends Error {
  readonly elapsedMs?: number;

  constructor(message: string, elapsedMs?: number) {
    super(message);
    this.name = "PickCancelled";
    this.elapsedMs = elapsedMs;
  }
}

export function isPickCancelled(error: unknown): error is PickCancelled {
  return error instanceof PickCancelled;
}
