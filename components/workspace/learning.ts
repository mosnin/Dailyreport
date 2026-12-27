import type { Item } from "./Workspace";

export type FieldSummary = { id: string; title: string; level: number; complete: number; total: number };
const levels = ["Unassessed", "Partial", "Covered", "Mastered", "Demonstrated mastery"];
const colors = ["#afb7c5", "#ffc56c", "#76aeff", "#c2a1fc", "#67e0bf"];

export function learningItems(fields: FieldSummary[] | null | undefined, demo = false): Item[] {
  const url = demo ? "/explore/learn" : "/learn";
  if (!fields?.length) {
    return [
      {
        id: "learn",
        label: "Learn",
        group: "Curriculum",
        status: fields === null ? "Offline" : fields ? "Ready" : "Loading",
        score: null,
        samples: [],
        color: "#a997fe",
        href: url,
        action: "Open Learn",
        description:
          fields === null
            ? "Your curriculum summary is unavailable. Open Learn to reconnect."
            : "Start with a field. Map systems and objectives, then attach evidence with your agent.",
      },
    ];
  }
  return fields.map((f) => ({
    id: "field-" + f.id,
    label: f.title,
    group: "Curriculum",
    color: colors[f.level] || colors[0],
    score: f.total ? Math.round((f.complete / f.total) * 100) : null,
    status: levels[f.level] || levels[0],
    samples: [],
    href: url + "?field=" + encodeURIComponent(f.id),
    action: "Open curriculum",
    description:
      f.complete +
      " of " +
      f.total +
      " objectives mastered. Your curriculum is scored separately from daily trackers.",
  }));
}
