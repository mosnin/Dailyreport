import { isDay } from "./progress";

export type Values = Record<string, string | number | undefined>;

// Compare only fields a person actually edited. An independent change to
// another metric should survive this save, including in another open tab.
export function checkInPatch(
  date: string,
  shape: Record<string, unknown>,
  existing: Record<string, unknown> | null,
  changes: Values,
  clear: string[] = [],
  expected?: Values,
) {
  if (!isDay(date)) throw Error("Choose a valid date.");
  const keys = Object.keys(shape);
  const changed = new Set([...Object.keys(changes), ...clear]);
  const patch: Values = {};
  for (const field of changed) {
    if (!keys.includes(field)) throw Error("Unknown check-in field.");
    if (expected !== undefined && existing?.[field] !== expected[field])
      throw Error("This answer changed in another session.");
    const value = changes[field];
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw Error("Enter a number.");
      if (
        ["energy", "nutrition", "mood", "stress", "financialStress"].includes(field) &&
        (!Number.isInteger(value) || value < 1 || value > 10)
      )
        throw Error("Choose a rating between 1 and 10.");
      if (["water", "exerciseMinutes", "sleepHours", "weight"].includes(field) && value < 0)
        throw Error("Use a non-negative number.");
      if ((field === "sleepHours" && value > 24) || (field === "exerciseMinutes" && value > 1440))
        throw Error("Choose a duration within one day.");
    }
    const str = typeof value === "string" ? value.trim() : value;
    patch[field] = clear.includes(field) || str === "" ? undefined : str;
  }
  if (!keys.some((k) => (changed.has(k) ? patch[k] !== undefined : existing?.[k] != null)))
    throw Error("Keep at least one answer.");
  return patch;
}

// An unreported expense must not appear to be zero.
export function savingsFraction({
  income,
  spending,
  saved,
}: {
  income?: number;
  spending?: number;
  saved?: number;
}) {
  if (income === undefined || income <= 0) return null;
  if (saved !== undefined) return saved / income;
  return spending === undefined ? null : (income - spending) / income;
}
