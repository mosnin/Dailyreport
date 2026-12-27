import { z } from "zod";

const access = z.enum(["off", "read", "write"]);
export const permissions = z.strictObject({
  reports: access,
  trackers: access,
  study: access,
  curriculum: z.enum(["off", "read", "assess", "manage"]),
}).refine(p => Object.values(p).some(level => level !== "off"), "Choose at least one permission.");

export type Permissions = z.infer<typeof permissions>;
export const newConnection = z.strictObject({
  label: z.string().trim().min(1).max(60),
  access: permissions,
});

const date = z.iso.date().describe("Calendar date in the learner's time zone (YYYY-MM-DD).");
const trackerId = z.string().min(1).max(64).describe("Tracker ID from list_trackers.");
const range = {
  from: date,
  to: date.describe("Last date to include, at most 30 days after from."),
};
const note = z.string().trim().max(4000);
const activity = z.string().trim().min(1).max(12000);
const key = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/);
export const reportTools = {
  get_daily_report: {
    area: "reports", write: false,
    description: "Read one daily report and its submittedAt revision. Returns null for an unwritten day.",
    input: z.strictObject({ date }),
  },
  list_daily_reports: {
    area: "reports", write: false,
    description: "Read the daily reflections and plans for an inclusive range of up to 31 days.",
    input: z.strictObject(range),
  },
  save_daily_report: {
    area: "reports", write: true,
    description: "Save a confirmed reflection and plan. Read first and supply expectedSubmittedAt to edit. Preserves custom answers and other prompts.",
    input: z.strictObject({
      date, dayActivity: activity, tomorrowPlan: activity, emotionalDrain: note.optional(),
      expectedSubmittedAt: z.int().nonnegative().optional().describe("Omit for a new day. Use submittedAt from get_daily_report when editing."),
    }),
  },
  list_trackers: {
    area: "trackers", write: false,
    description: "List active trackers, IDs, cadence, field keys, value types, units, weights and targets.",
    input: z.strictObject({}),
  },
  get_progress: {
    area: "trackers", write: false,
    description: "Read tracker scores, streaks, trends and the current life score. Unscored and missing data do not earn a score.",
    input: z.strictObject({}),
  },
  get_tracker_entries: {
    area: "trackers", write: false,
    description: "Read dated values and scores for one tracker over up to 31 days.",
    input: z.strictObject({ trackerId, ...range }),
  },
  create_tracker: {
    area: "trackers", write: true,
    description: "Create a single measurable daily or weekly target. Use value as the field key when logging it.",
    input: z.strictObject({
      name: z.string().trim().min(1).max(80),
      cadence: z.enum(["daily", "weekly"]),
      unit: z.string().trim().min(1).max(32),
      target: z.number().positive().max(1e12),
    }),
  },
  log_tracker: {
    area: "trackers", write: true,
    description: "Log or update a tracker for a date. Only supplied fields change. Use list_trackers keys and types. The website computes the score.",
    input: z.strictObject({
      trackerId, date, values: z.record(key, z.union([z.number(), z.boolean(), note])),
    }),
  },
  get_study_log: {
    area: "study", write: false,
    description: "Read study sessions and minutes over up to 31 days. These are personal notes, separate from assessment evidence.",
    input: z.strictObject(range),
  },
  log_study_session: {
    area: "study", write: true,
    description: "Record practice time and optional study notes. A study log never awards curriculum mastery.",
    input: z.strictObject({
      date, skill: z.string().trim().min(1).max(120), minutes: z.int().min(1).max(1440),
      whatLearned: note.optional(), notes: note.optional(),
    }),
  },
} as const;
export type ReportTool = keyof typeof reportTools;
export type ReportCall = {
  [N in ReportTool]: { name: N; args: z.infer<typeof reportTools[N]["input"]> }
}[ReportTool];

export function permits(access: Permissions, tool: (typeof reportTools)[ReportTool]) {
  const level = access[tool.area];
  return level === "write" || (level === "read" && !tool.write);
}

export function parseCall(input: unknown, access: Permissions): ReportCall | null {
  const envelope = z.strictObject({ name: z.string(), args: z.unknown() }).safeParse(input);
  if (!envelope.success || !Object.hasOwn(reportTools, envelope.data.name)) return null;
  const name = envelope.data.name as ReportTool;
  const tool = reportTools[name];
  if (!permits(access, tool)) return null;
  const parsed = tool.input.safeParse(envelope.data.args);
  if (!parsed.success) return null;
  if ("from" in parsed.data) {
    const days = (Date.parse(parsed.data.to) - Date.parse(parsed.data.from)) / 86400000;
    if (days < 0 || days > 30) return null;
  }
  return { name, args: parsed.data } as ReportCall;
}
