/**
 * Google Forms file-question attach sniff.
 * Contract (from live Forms DOM):
 * - Empty: `[role=list][aria-label="Selected files"]` has no listitems; Add File visible
 * - Attached: that list has a listitem chip (`jsname=XPtOyb`) with data-id / filename;
 *   Remove file appears; Add File is display:none
 */

import type { FileAttachSniff, FormsFileChip } from "../../types/index.js";

/** True when the Selected-files list contains at least one listitem (attached). */
export function selectedFilesListHasItem(html: string): boolean {
  const listMatch = html.match(
    /role=["']list["'][^>]*aria-label=["']Selected files["'][^>]*>([\s\S]*?)<\/div>/i,
  );
  // Nested divs — simpler: Selected files list followed eventually by listitem before Add File
  if (/aria-label=["']Selected files["'][\s\S]{0,400}?role=["']listitem["']/i.test(html)) {
    return true;
  }
  // Empty list often: aria-label="Selected files"></div>
  if (/aria-label=["']Selected files["']\s*>\s*</i.test(html)) {
    return false;
  }
  void listMatch;
  return /aria-label=["']Selected files["'][\s\S]*?role=["']listitem["']/i.test(
    html,
  );
}

/** Pull Drive chip metadata from an attached question HTML fragment. */
export function parseFormsFileChip(html: string): FileAttachSniff {
  if (!selectedFilesListHasItem(html)) {
    return { attached: false };
  }

  const driveId =
    html.match(/\bdata-id=["']([^"']+)["']/i)?.[1] ?? undefined;
  const mime =
    html.match(/\bdata-mime-type=["']([^"']+)["']/i)?.[1] ?? undefined;
  const viewLink = html
    .match(/\bdata-view-file-link=["']([^"']+)["']/i)?.[1]
    ?.replace(/&amp;/g, "&");
  const tooltip =
    html.match(/\bdata-tooltip=["']([^"']+\.[A-Za-z0-9]+)["']/i)?.[1] ??
    undefined;
  const openLabelName = html.match(
    /aria-label=["']Open file["'][\s\S]{0,800}?class=["'][^"']*ZXoVYe[^"']*["'][^>]*>([^<]+)</i,
  )?.[1];
  const filename =
    tooltip ||
    openLabelName?.trim() ||
    html.match(/>\s*([A-Za-z0-9_\-. ()]+\.(?:pdf|png|jpe?g|gif|docx?|xlsx?|pptx?|txt|csv|zip))\s*</i)?.[1];

  const meta: FormsFileChip = {
    filename: filename || undefined,
    mime: mime || undefined,
    driveId,
    viewLink,
  };
  return {
    attached: true,
    via: "selected-list",
    ...meta,
  };
}

/**
 * Browser-side sniff (Playwright serializes via toString).
 * Only trusts Selected-files listitems / local input.files — never bare Remove elsewhere.
 */
export function createFileAttachSniffer(): (question: string) => FileAttachSniff {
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
        document.querySelectorAll('[role="listitem"].Qr7Oae, .Qr7Oae, [role="listitem"]')
      );
      for (var j = 0; j < items.length; j++) {
        var item = items[j];
        var heading = item.querySelector('[role="heading"]');
        if (heading && norm(heading.textContent).toLowerCase() === String(q).toLowerCase()) {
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
        mime: f0 && f0.type ? f0.type : undefined,
        via: "input",
      };
    }

    var list = root.querySelector('[role="list"][aria-label="Selected files"]');
    if (!list) return { attached: false };
    var chipItem = list.querySelector('[role="listitem"]');
    if (!chipItem) return { attached: false };

    var chip =
      chipItem.querySelector('[jsname="XPtOyb"]') ||
      chipItem.querySelector("[data-id]");
    var driveId = chip ? chip.getAttribute("data-id") || undefined : undefined;
    var mime = chip ? chip.getAttribute("data-mime-type") || undefined : undefined;
    var viewLink = chip
      ? chip.getAttribute("data-view-file-link") || undefined
      : undefined;
    var filename =
      (chipItem.getAttribute("data-tooltip") || undefined) ||
      (chip ? chip.getAttribute("data-tooltip") || undefined : undefined);
    if (!filename) {
      var nameEl = chipItem.querySelector(".ZXoVYe, [jsname=\\"fmcmS\\"]");
      if (nameEl) filename = norm(nameEl.textContent) || undefined;
    }
    var remove = list.querySelector('[aria-label="Remove file"]');
    return {
      attached: true,
      via: remove ? "selected-list" : "selected-list-chip",
      filename: filename || undefined,
      mime: mime || undefined,
      driveId: driveId || undefined,
      viewLink: viewLink || undefined,
    };
    `,
  ) as (question: string) => FileAttachSniff;
}
