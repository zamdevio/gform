/** Display label for artifact list/picker (storage kind stays `run` | `batch`). */
export function artifactKindLabel(kind: "batch" | "run"): "batch" | "single" {
  return kind === "run" ? "single" : "batch";
}
