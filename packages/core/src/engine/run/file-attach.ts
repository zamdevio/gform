/**
 * Pure helpers for Forms file-chip detection (Drive / OS pick UI).
 * Kept free of Playwright/DOM so core builds without `lib: ["dom"]`.
 */

/** Match truncated chip names like `Group01_Studen...` or `Group01_Studen…`. */
export function matchTruncatedFilename(text: string): string | undefined {
  // No spaces / dots in the stem — otherwise greed swallows "Document Group01_…"
  // or eats trailing `...` when `.` is in the class.
  const m = text.match(/\b([A-Za-z0-9_\-]{3,}(?:…|\.\.\.))/);
  return m?.[1];
}

/** Match a filename with a common document/image extension. */
export function matchFilenameWithExt(text: string): string | undefined {
  const m = text.match(
    /\b([A-Za-z0-9_\-]+\.(?:pdf|png|jpe?g|gif|docx?|xlsx?|pptx?|txt|csv|zip|webp))\b/i,
  );
  return m?.[1];
}

export type FileAttachSniff = {
  attached: boolean;
  filename?: string;
  via?: string;
};

/**
 * Browser-side sniff as a Function (Playwright serializes via toString).
 * Avoids typing `document` / `Element` in core's Node-only tsconfig.
 */
export function createFileAttachSniffer(): (question: string) => FileAttachSniff {
  // Keep in sync with matchTruncatedFilename / matchFilenameWithExt.
  return new Function(
    "q",
    `"use strict";
    var norm = function (s) { return String(s || "").replace(/\\s+/g, " ").trim(); };
    var headings = Array.prototype.slice.call(
      document.querySelectorAll('[role="heading"], h1, h2, h3, legend, label')
    );
    var root = null;
    for (var i = 0; i < headings.length; i++) {
      var h = headings[i];
      if (norm(h.textContent).toLowerCase() !== String(q).toLowerCase()) continue;
      root = h.closest('[role="listitem"]') || h.closest(".Qr7Oae") || h.parentElement;
      break;
    }
    if (!root) {
      var items = Array.prototype.slice.call(
        document.querySelectorAll('[role="listitem"], .Qr7Oae')
      );
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        var t0 = norm(item.textContent);
        if (t0.toLowerCase().indexOf(String(q).toLowerCase()) === 0) {
          root = item;
          break;
        }
      }
    }
    if (!root) return { attached: false };

    var input = root.querySelector('input[type="file"]');
    if (input && input.files && input.files.length > 0) {
      var f0 = input.files.item ? input.files.item(0) : input.files[0];
      return {
        attached: true,
        filename: f0 && f0.name ? f0.name : undefined,
        via: "input",
      };
    }

    var controls = Array.prototype.slice.call(
      root.querySelectorAll("button, [role='button'], [aria-label]")
    );
    for (var c = 0; c < controls.length; c++) {
      var node = controls[c];
      var label = norm(
        node.getAttribute("aria-label") ||
          node.getAttribute("data-tooltip") ||
          node.getAttribute("title") ||
          ""
      );
      if (/remove|delete|clear file|clear upload/i.test(label)) {
        var fromLabel = label.replace(/^(remove|delete|clear)(\\s+file)?\\s*/i, "").trim();
        return {
          attached: true,
          filename:
            fromLabel && !/^(file|upload)?$/i.test(fromLabel) ? fromLabel : undefined,
          via: "remove",
        };
      }
    }

    var text = norm(root.textContent);
    var extHit = text.match(
      /\\b([A-Za-z0-9_\\-]+\\.(?:pdf|png|jpe?g|gif|docx?|xlsx?|pptx?|txt|csv|zip|webp))\\b/i
    );
    if (extHit && extHit[1]) {
      return { attached: true, filename: extHit[1], via: "text-ext" };
    }

    var truncHit = text.match(/\\b([A-Za-z0-9_\\-]{3,}(?:…|\\.\\.\\.))/);
    if (truncHit && truncHit[1]) {
      return { attached: true, filename: truncHit[1], via: "text-trunc" };
    }

    var empty = /\\b(add file|browse|select file from your device|choose file|select files from drive|add from drive)\\b/i.test(
      text
    );
    var uploadHint = /upload \\d+ supported file/i.test(text);

    if (uploadHint && !empty) {
      var stem = text.match(/\\b([A-Za-z][A-Za-z0-9_\\-]{5,})(?:…|\\.\\.\\.)?/);
      if (
        stem &&
        stem[1] &&
        /[0-9]/.test(stem[1]) &&
        stem[1].toLowerCase() !== String(q).toLowerCase()
      ) {
        return { attached: true, filename: stem[1], via: "upload-hint" };
      }
      var media = root.querySelector(
        'img, svg, [style*="background"], [data-icon], [aria-hidden="true"]'
      );
      if (media) {
        return { attached: true, filename: undefined, via: "chip-media" };
      }
      var iconBtns = controls.filter(function (n) {
        var lab = norm(n.getAttribute("aria-label") || n.textContent || "");
        return lab.length === 0 || lab === "×" || lab === "x" || lab === "✕";
      });
      if (iconBtns.length > 0) {
        return { attached: true, filename: undefined, via: "icon-x" };
      }
    }

    var named = root.querySelector(
      "[data-upload-file-name], [data-file-name], [data-filename]"
    );
    if (named) {
      var filename =
        named.getAttribute("data-upload-file-name") ||
        named.getAttribute("data-file-name") ||
        named.getAttribute("data-filename") ||
        undefined;
      return { attached: true, filename: filename || undefined, via: "attr" };
    }

    return { attached: false };
    `,
  ) as (question: string) => FileAttachSniff;
}
