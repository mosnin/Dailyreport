import type { Item } from "./Workspace";

export type FieldSummary = { id: string; title: string; level: number; complete: number; total: number };
const levels = ["Unassessed", "Partial", "Covered", "Mastered", "Demonstrated mastery"];
const colors = ["#898989", "#aaaba8", "#cececa", "#e4e5de", "#f9ffe5"];

export function learningItems(fields: FieldSummary[] | null | undefined, demo = false): Item[] {
  const url = demo ? "/explore/learn" : "/learn";
  if (!fields?.length) {
    return [
      {
        id: "learn",
        label: "Applied IQ",
        group: "Curriculum",
        status: fields === null ? "Offline" : fields ? "Ready" : "Loading",
        score: null,
        samples: [],
        color: "#dbdbdb",
        href: url,
        action: "Open library",
        description:
          fields === null
            ? "Your curriculum summary is unavailable. Open Applied IQ to reconnect."
            : "Start a curriculum to keep your notes, objectives and evidence together.",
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
      (f.total === 1 ? " objective mastered." : " objectives mastered."),
  }));
}
