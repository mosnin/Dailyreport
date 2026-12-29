import type { TrackerDraft, TrackerField } from "./trackers";

export function newField(key: string, type: TrackerField["type"] = "number", label = ""): TrackerField {
  const field = { key, label, type, weight: 0.25 };
  if (type === "text") return { ...field, weight: 0 };
  if (type === "boolean") return { ...field, direction: "boolean" };
  if (type === "scale") return { ...field, min: 1, max: 10, direction: "higher" };
  if (type === "duration") return { ...field, direction: "higher", unit: "min", target: 30 };
  return { ...field, direction: "higher", target: 1 };
}
export function blankTracker(): TrackerDraft {
  return { name: "", cadence: "daily", color: "sky", fields: [newField("field1")] };
}
export function nextKey(fields: TrackerField[]) {
  let index = fields.length + 1;
  while (fields.some((f) => f.key === "field" + index)) index++;
  return "field" + index;
}

// An existing field key identifies a column in historical entries. Reusing
// it for a different data type would give past answers a new meaning.
export function validationIssue(draft: TrackerDraft, original?: TrackerDraft): string {
  if (!draft.name.trim()) return "Give your tracker a name.";
  if (!draft.fields.length) return "Add at least one field.";
  if (original?.fields.some((old) => !draft.fields.some((f) => f.key === old.key && f.type === old.type)))
    return "Keep saved fields and their types to preserve earlier entries. Set the weight to zero to stop scoring a field.";
  const labels = new Set<string>();
  const keys = new Set<string>();
  for (const [i, f] of draft.fields.entries()) {
    const label = f.label.trim();
    if (!label) return "Name field " + (i + 1) + ".";
    if (labels.has(label.toLowerCase())) return "Give each field a different label.";
    labels.add(label.toLowerCase());
    if (!f.key || keys.has(f.key)) return "Two fields share an identifier. Remove the duplicate and add a new field.";
    keys.add(f.key);
    if (!Number.isFinite(f.weight) || f.weight < 0) return "Set the weight for " + label + " to 0 or more.";
    if (f.type === "scale") {
      const min = f.min ?? 1,
        max = f.max ?? 10;
      if (!Number.isInteger(min) || !Number.isInteger(max) || max <= min || max - min > 100)
        return (
          "Choose two whole numbers at most 100 apart for " + label + ", with the maximum above the minimum."
        );
    }
    if (f.type === "text" && f.weight > 0) return "Text fields only store notes. Set their weight to zero.";
    if ((f.type === "number" || f.type === "duration") && f.weight > 0) {
      const target = f.target;
      if (
        target === undefined ||
        !Number.isFinite(target) ||
        target < 0 ||
        (target === 0 && (!f.direction || f.direction === "higher"))
      )
        return "Set the target for " + label + (!f.direction || f.direction === "higher" ? " above 0." : " to 0 or more.");
      if (f.direction === "lower" && f.max !== undefined && f.max <= target)
        return "Set the maximum above the target for " + label + ".";
      if (
        f.direction === "target" &&
        ((f.max !== undefined && f.max < target) ||
          (f.min !== undefined && f.min > target) ||
          (f.max ?? target * 1.5) <= (f.min ?? 0))
      )
        return "Choose a scoring range that contains the target for " + label + ".";
    }
  }
  return "";
}

export function normalizeDraft(draft: TrackerDraft): TrackerDraft {
  const sum = draft.fields.reduce((total, f) => total + (f.type === "text" ? 0 : f.weight), 0);
  return {
    ...draft,
    name: draft.name.trim(),
    description: draft.description?.trim(),
    fields: draft.fields.map((f) => ({
      ...f,
      label: f.label.trim(),
      weight: sum && f.type !== "text" ? f.weight / sum : 0,
      ...(f.unit === undefined ? {} : { unit: f.unit.trim() }),
      ...(f.type === "scale" ? { min: f.min ?? 1, max: f.max ?? 10 } : {}),
    })),
  };
}
