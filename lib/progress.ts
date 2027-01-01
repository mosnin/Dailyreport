// Calendar dates are whole local days. Arithmetic uses UTC noon so a clock
// change cannot lengthen, shorten or interrupt a streak.
export const DAY_MS = 86_400_000;
const atNoon = (day: string) => Date.parse(day + "T12:00:00Z");

export function isDay(day: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(day)) return false;
  const n = atNoon(day);
  return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === day;
}

export function shiftDay(day: string, n: number) {
  return new Date(atNoon(day) + n * DAY_MS).toISOString().slice(0, 10);
}

// The account zone takes precedence over the current device while travelling.
// Older profiles can have a missing or retired IANA name.
export function reportZone(...candidates: unknown[]) {
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate || candidate.length > 100) continue;
    try {
      return new Intl.DateTimeFormat("en-US", { timeZone: candidate }).resolvedOptions().timeZone;
    } catch {
      // Continue to the next available zone.
    }
  }
  return "UTC";
}

export function calendarClock(zone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const day = (ms: number) => {
    const fields = Object.fromEntries(formatter.formatToParts(ms).map((p) => [p.type, p.value]));
    return [fields.year, fields.month, fields.day].join("-");
  };
  // A local day can be 23 or 25 hours and may have no midnight at all.
  // Find the first instant with a new calendar date, once per rollover.
  function nextDayAt(ms: number) {
    const today = day(ms);
    let lo = ms;
    let hi = ms + 2 * DAY_MS;
    while (hi - lo > 1) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (day(mid) === today) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  return { day, nextDayAt };
}

export function dayInZone(ms: number, zone: string) {
  return calendarClock(zone).day(ms);
}

// Saving a standalone problem can also create a dailyReports row.
// Preserve older one-prompt entries, but count only actual reflections.
export function hasReflection(responses: unknown) {
  if (!responses || typeof responses !== "object") return false;
  const fields = responses as Record<string, unknown>;
  return [fields.dayActivity, fields.tomorrowPlan].some((value) => typeof value === "string" && !!value.trim());
}

export type RecordDay = {
  date: string;
  report: boolean;
  trackers: number;
  minutes: number;
  practice: boolean;
};
export type AssessmentDay = {
  date: string;
  attempts: number;
  passes: number;
};
export type Day = RecordDay & AssessmentDay & { points: number };
export type ActivityPage = { days: RecordDay[]; previous: string | null };
export type StudyDestination = { objective:string|null; due:number; reviewAt:number|null; activeAt:number|null };
export type LearningProgress = {
  historyPending?: boolean;
  days: AssessmentDay[];
  mastered: number;
  demonstrated: number;
  fields: { id: string; title: string; level: number; complete: number; total: number; study?:StudyDestination }[];
};
export type History = {
  today: string;
  records: RecordDay[];
  learning: LearningProgress | null;
};

export const rewards = {
  report: 10,
  trackers: 5,
  practice: 5,
  minutes: 10,
  attempts: 10,
} as const;

export const emptyDay = (date: string): Day => ({
  date,
  report: false,
  trackers: 0,
  minutes: 0,
  practice: false,
  attempts: 0,
  passes: 0,
  points: 0,
});

function credit(d: Day) {
  return (
    (d.report ? rewards.report : 0) +
    (d.trackers > 0 ? rewards.trackers : 0) +
    (d.minutes > 0 ? rewards.minutes : 0) +
    (d.practice ? rewards.practice : 0) +
    (d.attempts > 0 ? rewards.attempts : 0)
  );
}

export function combine(history: History) {
  const days = new Map<string, Day>();
  const valid = (date: string) => isDay(date) && date <= history.today;
  for (const record of history.records) {
    if (!valid(record.date)) continue;
    const d = days.get(record.date) ?? emptyDay(record.date);
    // Window overlap or a replayed response must never multiply rewards.
    d.report ||= record.report;
    d.trackers = Math.max(d.trackers, record.trackers);
    d.practice ||= record.practice;
    d.minutes = Math.max(d.minutes, record.minutes);
    days.set(record.date, d);
  }
  for (const a of history.learning?.days ?? []) {
    if (!valid(a.date)) continue;
    const d = days.get(a.date) ?? emptyDay(a.date);
    d.attempts = Math.max(d.attempts, a.attempts);
    d.passes = Math.max(d.passes, a.passes);
    days.set(a.date, d);
  }
  return [...days.values()]
    .map((d) => ({ ...d, points: credit(d) }))
    .filter((d) => d.points > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function streak(dates: readonly string[], today: string) {
  const ordered = [...new Set(dates.filter((d) => isDay(d) && d <= today))].sort();
  let run = 0,
    best = 0,
    last = 0;
  for (const date of ordered) {
    const now = atNoon(date);
    run = now - last === DAY_MS ? run + 1 : 1;
    best = Math.max(best, run);
    last = now;
  }
  return { current: atNoon(today) - last <= DAY_MS ? run : 0, best, active: ordered.at(-1) === today };
}

export const levelSize = 100;
export function summarize(history: History) {
  const days = combine(history);
  const points = days.reduce((sum, d) => sum + d.points, 0);
  const level = Math.floor(points / levelSize) + 1;
  const run = (when: (d: Day) => boolean) =>
    streak(
      days.filter(when).map((d) => d.date),
      history.today,
    );
  const active = run(() => true);
  const reports = run((d) => d.report);
  const tracking = run((d) => d.trackers > 0);
  const studying = run((d) => d.minutes > 0 || d.attempts > 0);
  const studyMinutes = days.reduce((sum, d) => sum + d.minutes, 0);
  const entries = days.reduce((sum, d) => sum + d.trackers, 0);
  const reportCount = days.filter((d) => d.report).length;
  const together = days.filter((d) => d.report && (d.minutes > 0 || d.attempts > 0)).length;
  const badges = [
    {
      id: "journal",
      title: "First reflection",
      description: "Save a daily report",
      earned: reportCount,
      goal: 1,
      unit: "reports",
      href: "/reports/daily",
    },
    {
      id: "routine",
      title: "Full week",
      description: "Stay active for 7 consecutive days",
      earned: active.best,
      goal: 7,
      unit: "days",
      href: "/today",
    },
    {
      id: "pair",
      title: "In context",
      description: "On 3 different days, study and save a daily report",
      earned: together,
      goal: 3,
      unit: "days",
      href: "/reports/education",
    },
    {
      id: "log",
      title: "Field notes",
      description: "Record a tracker entry on 10 different days",
      earned: days.filter((d) => d.trackers > 0).length,
      goal: 10,
      unit: "days",
      href: "/trackers",
    },
    {
      id: "hour",
      title: "Deep study",
      description: "Log 5 hours of study",
      earned: studyMinutes,
      goal: 300,
      unit: "min",
      href: "/reports/education",
    },
    {
      id: "independent",
      title: "Independent work",
      description: "Pass an assessment without help",
      earned: days.filter((d) => d.passes > 0).length,
      goal: 1,
      unit: "day",
      href: "/learn#evidence",
    },
    {
      id: "transfer",
      title: "Transfer",
      description: "Demonstrate mastery on a new task at least a week later",
      earned: history.learning?.demonstrated ?? 0,
      goal: 1,
      unit: "objective",
      href: "/learn#analytics",
    },
    {
      id: "month",
      title: "Steady practice",
      description: "Be active on 30 different days",
      earned: days.length,
      goal: 30,
      unit: "days",
      href: "/today",
    },
    {
      id: "century",
      title: "A hundred days",
      description: "Write 100 daily reports",
      earned: reportCount,
      goal: 100,
      unit: "reports",
      href: "/reports/daily",
    },
  ].map((b) => ({
    ...b,
    unlocked: b.earned >= b.goal,
    unavailable: !history.learning && ["independent", "transfer"].includes(b.id),
  }));
  return {
    days,
    active,
    reports,
    tracking,
    studying,
    points,
    level,
    studyMinutes,
    entries,
    reportCount,
    within: points % levelSize,
    remaining: levelSize - (points % levelSize),
    badges,
    unlocked: badges.filter((b) => b.unlocked).length,
    today: history.today,
    learning: history.learning,
    current: days.find((d) => d.date === history.today) ?? emptyDay(history.today),
  };
}
export type Progress = ReturnType<typeof summarize>;

export function period(days: Day[], today: string, length: number) {
  const index = new Map(days.map((d) => [d.date, d]));
  const dates = Array.from({ length }, (_, i) => shiftDay(today, i - length + 1));
  const rows = dates.map((date) => {
    const current = index.get(date) ?? emptyDay(date);
    const prior = index.get(shiftDay(date, -length));
    return { ...current, previous: prior?.points ?? 0 };
  });
  const current = rows.reduce((sum, d) => sum + d.points, 0);
  const previous = rows.reduce((sum, d) => sum + d.previous, 0);
  return {
    rows,
    current,
    previous,
    change: current - previous,
    active: rows.filter((d) => d.points > 0).length,
    minutes: rows.reduce((sum, d) => sum + d.minutes, 0),
    reports: rows.filter((d) => d.report).length,
    trackers: rows.reduce((sum, d) => sum + d.trackers, 0),
    attempts: rows.reduce((sum, d) => sum + d.attempts, 0),
  };
}

export async function readHistory(today: string, read: (through: string) => Promise<ActivityPage>) {
  const pages: RecordDay[][] = [];
  let through: string | null = today;
  while (through) {
    const page: ActivityPage = await read(through);
    pages.push(page.days);
    if (page.previous && (!isDay(page.previous) || page.previous >= through))
      throw Error("Invalid progress window");
    through = page.previous;
  }
  return pages.reverse().flat();
}
