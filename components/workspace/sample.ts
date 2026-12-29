import type { Item } from "./Workspace";
import { learningItems } from "./learning";
const tracker = (id: string, label: string, color: string, samples: number[], description: string): Item => ({
  id,
  label,
  group: "Tracker",
  color,
  samples,
  score: samples.at(-1)!,
  description,
  href: "#example-" + id,
  action: "See the last week",
  status: id === "movement" ? "Due" : "Logged",
});
export const trackers = [
  tracker(
    "sleep",
    "Sleep",
    "#fafbf3",
    [60, 62, 83, 74, 84, 79, 89],
    "Sleep duration and wake time. You met your target of eight hours on four nights this week.",
  ),
  tracker(
    "focus",
    "Deep work",
    "#aeaead",
    [47, 62, 59, 78, 65, 89, 92],
    "Time spent working without interruptions. Your longest block this week was 95 minutes.",
  ),
  tracker(
    "movement",
    "Movement",
    "#f9ffe5",
    [89, 58, 75, 64, 57, 74, 71],
    "Walks, mobility and strength. Your last entry was a 35 minute walk yesterday.",
  ),
];
export const rituals = ["Read a chapter", "Walk outside", "Plan tomorrow"];
export const fields = learningItems(
  [
    { id: "s124", title: "Economics", level: 2, complete: 14, total: 18 },
    { id: "s0", title: "Systems thinking", level: 4, complete: 18, total: 18 },
  ],
  true,
);
export const report: Item = {
  id: "report",
  label: "Daily report",
  group: "Report",
  score: null,
  samples: [100, 100, 100, 100, 100, 100, 100],
  color: "#e5ebd7",
  status: "Submitted",
  href: "#example-report",
  action: "Read sample report",
  description: "A morning of focused work, a walk at lunch and an economics question to revisit tomorrow.",
};
