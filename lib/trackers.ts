// Keep the persisted palette IDs compatible with existing trackers.
export const TRACKER_TONES: Record<string, string> = {
  sky: "Ivory",
  emerald: "Sage",
  violet: "Pewter",
  amber: "Pearl",
  rose: "Chalk",
  orange: "Ash",
  blue: "Frost",
  pink: "Snow",
  lime: "Linen",
  cyan: "Mist",
  indigo: "Stone",
  teal: "Silver",
};
export const TRACKER_COLORS: Record<string, string> = {
  sky: "#f9ffe5",
  emerald: "#c3c9b7",
  violet: "#a5a5a5",
  amber: "#ecece8",
  rose: "#f3f3f3",
  orange: "#b9b9b6",
  blue: "#e5e8e0",
  pink: "#ffffff",
  lime: "#e2e7d2",
  cyan: "#d4d9d3",
  indigo: "#969694",
  teal: "#c7c7c7",
};

export function trackerColor(key?: string): string {
  return TRACKER_COLORS[key ?? ""] ?? TRACKER_COLORS.sky;
}

export type TrackerField = {
  key: string;
  label: string;
  type: "number" | "scale" | "boolean" | "duration" | "text";
  unit?: string;
  min?: number;
  max?: number;
  target?: number;
  direction?: "higher" | "lower" | "target" | "boolean";
  weight: number;
};

export type TrackerDraft = {
  name: string;
  color: string;
  description?: string;
  cadence: "daily" | "weekly";
  fields: TrackerField[];
};

/** The dashboard headline and every point in its history use the same scale. */
export function lifeScore(average: number): number;
export function lifeScore(average: unknown): number | null;
export function lifeScore(average: unknown) {
  if (typeof average !== "number" || !Number.isFinite(average)) return null;
  return Math.round(300 + (Math.max(0, Math.min(100, average)) / 100) * 550);
}

export function scoreWindow(cadence: TrackerDraft["cadence"]) {
  return cadence === "weekly" ? "8-week average" : "14-day average";
}

/** First letter of a tracker name, for the colored identity mark (no emojis). */
export function trackerInitial(name?: string): string {
  const c = (name ?? "").trim()[0];
  return c ? c.toUpperCase() : "?";
}

/** Only show normalized weights, never raw values from an editable draft. */
export function weightLabel(weight: number): string {
  if (!weight) return "Note only";
  return weight < 0.01 ? "<1% weight" : Math.round(weight * 100) + "% weight";
}

/** What "good" looks like for a field, in plain words (replaces direction/target jargon). */
export function fieldMeaning(field: TrackerField): string {
  if (field.type === "text" || (field.weight ?? 0) <= 0) return "Saved without a score";
  if (field.type === "boolean") return field.direction === "lower" ? "Goal is No" : "Goal is Yes";
  const unit = field.unit ? ` ${field.unit}` : "";
  switch (field.direction) {
    case "lower":
      return field.target != null ? `Aim for ${field.target}${unit} or less` : "Lower is better";
    case "target":
      return field.target != null ? `Aim for ${field.target}${unit}` : "Aim for the target";
    case "boolean":
      return "Goal is Yes";
    default:
      return field.target != null ? `Aim for ${field.target}${unit} or more` : "Higher is better";
  }
}

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

// The browser preview, Convex and MCP all use this scoring function.
export function scoreField(field: TrackerField, value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  if ((field.weight ?? 0) <= 0 || field.type === "text") return null;
  if (field.type === "boolean") {
    const on = value === true || value === "true";
    return field.direction === "lower" ? (on ? 0 : 100) : on ? 100 : 0;
  }
  const num = Number(value);
  if (Number.isNaN(num)) return null;
  if (field.type === "scale") {
    const min = field.min ?? 1;
    const max = field.max ?? 10;
    const t = (num - min) / Math.max(max - min, 1);
    return clamp((field.direction === "lower" ? 1 - t : t) * 100);
  }
  const dir = field.direction ?? "higher";
  if (dir === "lower") {
    const target = field.target ?? 0;
    if (num <= target) return 100;
    const ref = (field.max ?? target * 2) - target || 1;
    return clamp(100 - ((num - target) / ref) * 100);
  }
  if (dir === "target") {
    const target = field.target ?? num;
    const range = (field.max ?? target * 1.5) - (field.min ?? 0) || 1;
    return clamp(100 - (Math.abs(num - target) / range) * 100);
  }
  const target = field.target ?? field.max ?? num;
  if (target <= 0) return num > 0 ? 100 : 0;
  return clamp((num / target) * 100);
}

export function scoreEntry(fields: TrackerField[], values: Record<string, unknown>): number | null {
  let sum = 0;
  let weights = 0;
  for (const field of fields) {
    const score = scoreField(field, values?.[field.key]);
    if (score === null) continue;
    sum += score * field.weight;
    weights += field.weight;
  }
  return weights > 0 ? Math.round(clamp(sum / weights)) : null;
}

/** Per-field contribution breakdown for a single entry's values. */
export function contributions(fields: TrackerField[], values: Record<string, unknown>) {
  const scored = fields.filter((f) => (f.weight ?? 0) > 0);
  const wsum = scored.reduce((a, f) => a + (f.weight ?? 0), 0) || 1;
  return scored.map((f) => {
    const s = scoreField(f, values?.[f.key]);
    return {
      key: f.key,
      label: f.label,
      score: s,
      weightPct: Math.round(((f.weight ?? 0) / wsum) * 100),
    };
  });
}

export function trackerValueValid(field: TrackerField, value: unknown) {
  if (field.type === "text") return typeof value === "string";
  if (field.type === "boolean") return typeof value === "boolean";
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (field.type === "scale")
    return Number.isInteger(value) && value >= (field.min ?? 1) && value <= (field.max ?? 10);
  return field.type !== "duration" || value >= 0;
}

export function hasTrackerData(values: unknown): boolean {
  return (
    !!values &&
    typeof values === "object" &&
    !Array.isArray(values) &&
    Object.values(values).some(
      (v) => typeof v === "boolean" || Number.isFinite(v) || (typeof v === "string" && !!v.trim()),
    )
  );
}

export function trackerIssue(fields: TrackerField[], values: Record<string, unknown>): string | null {
  for (const f of fields) {
    const value = values[f.key];
    if (value === undefined || value === "" || trackerValueValid(f, value)) continue;
    if (f.type === "duration") return "Enter a non-negative duration for " + f.label + ".";
    if (f.type === "scale")
      return "Choose a value between " + (f.min ?? 1) + " and " + (f.max ?? 10) + " for " + f.label + ".";
    return "Check the value for " + f.label + ".";
  }
  return null;
}
