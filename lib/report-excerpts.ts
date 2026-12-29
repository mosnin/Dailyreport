import { z } from "zod";

// Legacy journals store open-ended answers. Extract only text that was
// actually recorded. Never pass an unrecognized object to a model.
const text = z.string().trim().catch("");
const problem = z
  .union([text.pipe(z.string().min(1)), z.object({ title: text }).transform((p) => p.title)])
  .catch("");
const excerpt = z.object({
  dayActivity: text,
  emotionalDrain: text,
  tomorrowPlan: text,
  problemsToSolve: z.array(problem).catch([]),
});

export function reportExcerpt(raw: unknown) {
  return excerpt.parse(raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {});
}
