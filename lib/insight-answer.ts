import { z } from "zod";

// Bound chart data at the AI boundary. A malformed optional chart must
// never prevent a learner from reading a valid written answer.
const key = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((name) => !["__proto__", "constructor", "prototype"].includes(name));
const keys = z.array(key).min(1).max(6);
const common = {
  title: z.string().trim().min(1).max(160),
  description: z.string().max(600).nullish(),
  data: z
    .array(z.record(key, z.union([z.string().max(256), z.number().finite(), z.null()])))
    .min(1)
    .max(365),
};
const trend = { xKey: key, dataKeys: keys };
const spec = z.discriminatedUnion("type", [
  z.object({ ...common, type: z.literal("line"), ...trend }),
  z.object({ ...common, type: z.literal("bar"), ...trend }),
  z.object({ ...common, type: z.literal("pie"), nameKey: key, valueKey: key }),
  z.object({ ...common, type: z.literal("radar"), radarKeys: keys, radarNameKey: key }),
]);
export type ChartSpec = {
  type: "line" | "bar" | "pie" | "radar";
  title: string;
  description?: string | null;
  data: Record<string, string | number | null>[];
  xKey?: string;
  dataKeys?: string[];
  nameKey?: string;
  valueKey?: string;
  radarKeys?: string[];
  radarNameKey?: string;
};
export type Answer = { message: string; chart: ChartSpec | null };

export function readAnswer(raw: string): Answer {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    value = { message: raw.startsWith("{") ? "" : raw };
  }
  const answer = z
    .object({ message: z.string().trim().min(1), chart: z.unknown().optional() })
    .safeParse(value);
  if (!answer.success) throw Error("Couldn’t read this answer. Try again.");
  const plot = spec.safeParse(answer.data.chart);
  return { message: answer.data.message, chart: plot.success ? plot.data : null };
}

const suggestion = z.object({
  problemTitle: z.string().trim().min(1).max(2000),
  aiResolved: z.boolean(),
  aiEvidence: z.string().trim().min(1).max(2000),
});

export function problemSuggestions(raw: string, titles: readonly string[]) {
  const allowed = new Set(titles.map((t) => t.trim().toLowerCase()));
  const { results } = z.object({ results: z.array(suggestion).max(250) }).parse(JSON.parse(raw));
  return results.filter((row) => allowed.delete(row.problemTitle.toLowerCase()));
}
