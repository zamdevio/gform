import type { PreferAskHost, PreferAskTextHost } from "@zamdevio/gform-core";
import { isPromptCancel } from "../edit/cancel.js";
import { input, select } from "./prompt.js";

/** CLI host for core `-pa` menus (TTY select via shared/prompt). */
export function createPreferAskHost(): PreferAskHost {
  return async (req) => {
    try {
      return await select({
        message: req.question,
        choices: req.choices.map((c) => ({
          name: c.name,
          value: c.value,
          description: c.description,
        })),
      });
    } catch (error) {
      if (isPromptCancel(error)) return null;
      throw error;
    }
  };
}

/** CLI free-text host for rematch path / Drive id|link / remote url / maxBytes. */
export function createPreferAskTextHost(): PreferAskTextHost {
  return async (req) => {
    try {
      return await input({
        message: req.question,
        default: req.default,
      });
    } catch (error) {
      if (isPromptCancel(error)) return null;
      throw error;
    }
  };
}
