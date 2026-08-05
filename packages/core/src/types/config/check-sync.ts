import type { FormConfig, Step } from "../../config/schema.js";

/** One proposed change from live inspect → local YAML. */
export type CheckSyncChange =
  | {
      kind: "accept";
      question: string;
      from: string[];
      to: string[];
    }
  | {
      kind: "maxBytes";
      question: string;
      from: number | undefined;
      to: number;
    }
  | {
      kind: "maxFiles";
      question: string;
      from: number | undefined;
      to: number;
    }
  | {
      kind: "add-step";
      question: string;
      step: Step;
    }
  | {
      kind: "orphan-step";
      question: string;
      action: string;
    };

export type CheckSyncDiff = {
  changes: CheckSyncChange[];
  /** True when applying would rewrite the form file. */
  hasWrites: boolean;
};

export type CheckSyncResult = {
  path: string;
  config: FormConfig;
  patched: FormConfig;
  diff: CheckSyncDiff;
  /** Serialized patched YAML (stamped) when hasWrites. */
  yaml?: string;
};
