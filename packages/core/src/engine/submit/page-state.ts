import type { Page } from "playwright";
import type { AssistPageState, AssistPagePhase } from "../../types/submit/index.js";

/**
 * Classify the live Forms page for assist watches / post-Enter gates.
 * Intentionally cheap — URL + body snippets, not a full submit probe.
 */
export async function readAssistPageState(page: Page): Promise<AssistPageState> {
  let url = "";
  let body = "";
  try {
    url = page.url();
    body = (
      (await page.locator("body").innerText({ timeout: 2000 }).catch(() => "")) ||
      ""
    ).toLowerCase();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (/has been closed|Target page|Target context|browser has been closed/i.test(msg)) {
      return {
        phase: "unknown",
        url: "",
        fingerprint: "closed",
        evidence: "browser/page closed",
      };
    }
    throw error;
  }

  const lowerUrl = url.toLowerCase();
  const fingerprint = `${url}|${body.length}|${body.slice(0, 240)}`;

  const phase = classifyPhase(lowerUrl, body);
  return {
    phase,
    url,
    fingerprint,
    evidence: phaseEvidence(phase, url),
  };
}

function classifyPhase(lowerUrl: string, body: string): AssistPagePhase {
  if (/formresponse/i.test(lowerUrl)) return "submitted";
  if (
    body.includes("your response has been recorded") ||
    body.includes("response has been recorded") ||
    body.includes("thanks for responding") ||
    body.includes("thank you for responding") ||
    body.includes("submit another response")
  ) {
    return "submitted";
  }

  if (
    lowerUrl.includes("closedform") ||
    body.includes("no longer accepting responses") ||
    body.includes("not accepting responses")
  ) {
    return "closed";
  }

  if (
    body.includes("already responded") ||
    body.includes("already filled out this form") ||
    body.includes("you've already responded")
  ) {
    return "already";
  }

  if (
    lowerUrl.includes("accounts.google.com") ||
    body.includes("you need permission") ||
    body.includes("sign in to continue") ||
    (body.includes("sign in required") && !body.includes("sign in to google to save"))
  ) {
    return "login";
  }

  if (
    body.includes("unusual traffic") ||
    body.includes("i'm not a robot") ||
    (body.includes("recaptcha") && !/viewform/i.test(lowerUrl))
  ) {
    return "captcha";
  }

  if (/viewform/i.test(lowerUrl)) return "fillable";
  return "unknown";
}

function phaseEvidence(phase: AssistPagePhase, url: string): string | undefined {
  switch (phase) {
    case "submitted":
      return `confirmation / formResponse (${url})`;
    case "closed":
      return `form closed (${url})`;
    case "already":
      return "already-responded page";
    case "login":
      return `login wall (${url})`;
    case "captcha":
      return "captcha / unusual traffic";
    default:
      return undefined;
  }
}

/** True when the operator left a fillable form — run cannot continue filling. */
export function isAssistPageDead(phase: AssistPagePhase): boolean {
  return (
    phase === "submitted" ||
    phase === "closed" ||
    phase === "already" ||
    phase === "login"
  );
}

export function assistAdvancedMessage(state: AssistPageState): string {
  switch (state.phase) {
    case "submitted":
      return (
        "Form was submitted in the browser while gform was paused (assist). " +
        "Cannot continue remaining steps — re-run and let the worker submit, " +
        "or only do the asked assist (e.g. file upload) then press Enter."
      );
    case "closed":
      return "Form closed while assisting — nothing left to fill.";
    case "already":
      return "Already-responded page while assisting — hard wall, cannot continue.";
    case "login":
      return (
        "Hit a login wall during assist. Sign in in the window and press Enter, " +
        "or re-run with --auth."
      );
    default:
      return `Page left the fillable form during assist (${state.phase}).`;
  }
}
