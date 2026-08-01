import type {
  OperationId,
  RunEmitter,
  RunEvent,
  RunMessageChannel,
  RunMessageLevel,
} from "../../types/shared/run/index.js";

export type { RunEmitter, RunEvent, OperationId, RunMessageLevel, RunMessageChannel } from "../../types/shared/run/index.js";

export const noopRunEmitter: RunEmitter = () => {};

export function nowMs(): number {
  return Date.now();
}

/** Emit a `run.*` event (guarded; never throws). */
export function emitRunEvent(emit: RunEmitter | undefined, event: RunEvent): void {
  if (!emit) return;
  try {
    emit(event);
  } catch {
    // Host subscribers must not crash the engine.
  }
}

export function emitRunMessage(
  emit: RunEmitter | undefined,
  input: {
    op: OperationId;
    runId?: string;
    level: RunMessageLevel;
    channel?: RunMessageChannel;
    message: string;
    data?: Record<string, string | number | boolean | null>;
    at?: number;
  },
): void {
  emitRunEvent(emit, {
    type: "run.message",
    op: input.op,
    runId: input.runId,
    at: input.at ?? nowMs(),
    level: input.level,
    ...(input.channel !== undefined ? { channel: input.channel } : {}),
    message: input.message,
    ...(input.data !== undefined ? { data: input.data } : {}),
  });
}
