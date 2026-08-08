import type { FormInspection, FormModel } from "../../../types/inspect/index.js";
import { formPageCount, logicalSectionCount } from "./pages.js";

/** Host-facing inspect view derived from the shared FormModel. */
export function inspectionFromModel(model: FormModel): FormInspection {
  const typeCounts: Record<string, number> = {};
  for (const q of model.items) {
    typeCounts[q.type] = (typeCounts[q.type] ?? 0) + 1;
  }
  const pageCount = formPageCount(model.items);

  return {
    url: model.url,
    formId: model.formId,
    title: model.title,
    description: model.description,
    questionCount: model.items.filter((q) => q.answerable).length,
    pageCount,
    sectionCount: logicalSectionCount(model.items),
    questions: model.items,
    typeCounts,
    flags: model.flags,
    notes: model.notes,
    unknownTypeCodes: model.unknownTypeCodes,
  };
}
