import { analyze, passed, replay } from "../components/university/lib/model.mjs";
import { studyDestinations } from "../components/university/lib/schedule.mjs";
import { dayInZone, type AssessmentDay, type LearningProgress } from "./progress";

// Match the reader's assessment rules, including the recent review decision.
// Share only counts, dates, curriculum headings and an opaque next-page ID.
export function learningProgress(record: unknown, zone: string, now: number): LearningProgress {
  if (!record || typeof record !== "object" || !("events" in record) || !Array.isArray(record.events))
    throw Error("Invalid learning record");
  const state = replay(record.events.filter((event) => Number.isFinite(event.at) && event.at <= now));
  const graph = analyze(state, now);
  const destinations = studyDestinations(graph,now);
  const days = new Map<string, AssessmentDay>();
  for (const a of state.attempts as { review?: string; at: number }[]) {
    if (a.review === "reject" || !Number.isFinite(a.at) || a.at > now) continue;
    const date = dayInZone(a.at, zone);
    const row = days.get(date) ?? { date, attempts: 0, passes: 0 };
    row.attempts++;
    if (passed(a)) row.passes++;
    days.set(date, row);
  }
  return {
    ...("historyPending" in record && record.historyPending === true ? { historyPending: true } : {}),
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
    mastered: graph.leaves.filter((n: { level: number }) => n.level >= 3).length,
    demonstrated: graph.leaves.filter((n: { level: number }) => n.level === 4).length,
    fields: graph.fields.map(
      (n: { id: string; title: string; level: number; complete: number; leaves: string[] }) => ({
        id: n.id,
        title: n.title,
        level: n.level,
        complete: n.complete,
        total: n.leaves.length,
        study: destinations.get(n.id),
      }),
    ),
  };
}
