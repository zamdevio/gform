import type {
  FormFetchGate,
  FormFetchMeta,
  FormInspection,
  FormModel,
} from "../../types/inspect/index.js";
import type { FetchedFormHtml } from "./fetch.js";

/**
 * Classify inspect/init outcome from HTTP + parsed model.
 * Separates invalid URL (handled earlier), unavailable, login, bot, closed, ok, unparsed.
 */
export function classifyFormFetch(opts: {
  fetched: FetchedFormHtml;
  model: FormModel;
  inspection: FormInspection;
}): FormFetchMeta {
  const { fetched, model, inspection } = opts;
  const reasons: string[] = [];
  const finalUrl = fetched.finalUrl;
  const status = fetched.httpStatus;
  const lower = fetched.html.toLowerCase();
  const urlLower = finalUrl.toLowerCase();

  const base = {
    httpStatus: status,
    finalUrl,
    usedAuth: fetched.usedAuth,
    authProfile: fetched.authProfile,
  };

  // HTTP hard fails
  if (status === 404 || status === 410) {
    reasons.push(`HTTP ${status} — form link is gone or never existed.`);
    return { gate: "unavailable", reasons, ...base };
  }
  if (status >= 500) {
    reasons.push(`HTTP ${status} — Google Forms server error; retry later.`);
    return { gate: "unavailable", reasons, ...base };
  }

  if (inspection.flags.looksBotCheck || model.flags.looksBotCheck) {
    reasons.push(
      "Google bot-check / unusual-traffic page — solve CAPTCHA with headed --assist (no bypass).",
    );
    return { gate: "bot_check", reasons, ...base };
  }

  if (inspection.flags.looksClosed || model.flags.looksClosed) {
    reasons.push("Form appears closed / not accepting responses.");
    return { gate: "closed", reasons, ...base };
  }

  const loginHints = collectLoginReasons({
    html: fetched.html,
    lower,
    urlLower,
    hasFb: Boolean(model.formId || model.items.length),
    usedAuth: fetched.usedAuth,
  });

  const hasQuestions = inspection.questionCount > 0 || model.items.some((i) => i.answerable);

  if (hasQuestions && inspection.flags.fillable) {
    return {
      gate: "ok",
      reasons: fetched.usedAuth
        ? [`Fetched with auth profile "${fetched.authProfile ?? "?"}".`]
        : ["Fetched anonymously."],
      ...base,
    };
  }

  if (hasQuestions) {
    // Parsed but not fillable — still useful for init
    if (loginHints.length) {
      return { gate: "login_required", reasons: loginHints, ...base };
    }
    return {
      gate: "ok",
      reasons: ["Questions parsed (fillable flag soft)."],
      ...base,
    };
  }

  // No FB / no questions
  if (loginHints.length) {
    return { gate: "login_required", reasons: loginHints, ...base };
  }

  if (
    /form.*(not found|doesn't exist|no longer|removed|unavailable)/i.test(lower) ||
    status === 404
  ) {
    reasons.push("Page says the form is missing or unavailable.");
    return { gate: "unavailable", reasons, ...base };
  }

  reasons.push(
    "HTML fetched but FB_PUBLIC_LOAD_DATA_ missing — unknown page shape (login, removed, or blocked).",
  );
  if (!fetched.usedAuth) {
    reasons.push(
      "Possible: file-upload / org-restricted form requires Google sign-in → retry with --auth / --profile.",
    );
  } else {
    reasons.push(
      "Auth was used but still no form body — try another profile, re-create auth, or confirm the account can open the form in a browser.",
    );
  }
  return { gate: "unparsed", reasons, ...base };
}

function collectLoginReasons(opts: {
  html: string;
  lower: string;
  urlLower: string;
  hasFb: boolean;
  usedAuth: boolean;
}): string[] {
  const reasons: string[] = [];
  const { lower, urlLower, hasFb, usedAuth } = opts;

  if (
    urlLower.includes("accounts.google.com") ||
    urlLower.includes("servicelogin") ||
    urlLower.includes("/signin")
  ) {
    reasons.push("Final URL is a Google sign-in page (accounts.google.com).");
  }

  if (
    lower.includes("sign in to continue") ||
    lower.includes("you need permission") ||
    lower.includes("sign in required") ||
    lower.includes("you need a google account") ||
    (lower.includes("sign in") && lower.includes("google account") && !hasFb)
  ) {
    reasons.push("Page copy asks for Google sign-in / permission.");
  }

  // File upload always forces account linkage
  if (
    !hasFb &&
    (lower.includes("upload files") ||
      lower.includes("when you upload files") ||
      lower.includes("file upload") ||
      lower.includes("associated with your google account will be recorded"))
  ) {
    reasons.push(
      "File-upload forms require a signed-in Google account (anonymous fetch cannot see questions).",
    );
  }

  if (!hasFb && /data-is-logged-in="false"/i.test(opts.html)) {
    reasons.push('Page marks data-is-logged-in="false".');
  }

  if (reasons.length && !usedAuth) {
    reasons.push(
      "Fix: gform inspect <url> --auth   or   --profile <name>   (same as run -A / -pr).",
    );
  }
  if (reasons.length && usedAuth) {
    reasons.push(
      "Auth profile loaded but still blocked — wrong account, expired session (gform auth verify), or org-only form.",
    );
  }

  return reasons;
}

export function gateErrorMessage(meta: FormFetchMeta): string {
  const head = gateHeadline(meta.gate);
  const body = meta.reasons.map((r) => `  · ${r}`).join("\n");
  return body ? `${head}\n${body}` : head;
}

function gateHeadline(gate: FormFetchGate): string {
  switch (gate) {
    case "invalid_url":
      return "Invalid form URL.";
    case "unavailable":
      return "Form unavailable.";
    case "login_required":
      return "Form requires Google sign-in (login wall).";
    case "bot_check":
      return "Google bot-check / unusual traffic.";
    case "closed":
      return "Form is closed.";
    case "unparsed":
      return "Could not extract form questions.";
    case "ok":
      return "OK";
  }
}
