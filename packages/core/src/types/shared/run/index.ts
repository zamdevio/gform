/**
 * Run / emit event types — Wave C fills `RunEvent`, `RunEmitter`, etc.
 */
export type RunEmitter = (event: { readonly type: string }) => void;
