import type { RunEmitter } from "../../types/shared/run/index.js";

/** No-op emitter for JSON / silent hosts (Wave C expands). */
export const noopRunEmitter: RunEmitter = () => {};

export function emitRunEvent(emit: RunEmitter | undefined, event: { readonly type: string }): void {
  if (!emit) return;
  try {
    emit(event);
  } catch {
    // Host subscribers must not crash the engine.
  }
}
