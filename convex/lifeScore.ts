import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { dayInZone, hasReflection, isDay } from "../lib/progress";
import { goalPeriods, type GoalCategory } from "../lib/periods";
import { savingsFraction } from "../lib/metrics";
import { query } from "./_generated/server";
import { v } from "convex/values";

// Scores summarize recorded values within the selected account's calendar.
// Absence of a measurement is not a zero. Mutable goals and growth items
// have no dated completion history and only contribute to the current day.

export const AREA_KEYS = ["health", "goals", "finance", "emotional", "progress", "execution"] as const;
export type AreaKey = (typeof AREA_KEYS)[number];

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const dayStr = (ms: number) => new Date(ms).toISOString().split("T")[0];
const DAY = 86400000;

function avg(nums: number[]): number | null {
  const valid = nums.filter((n) => typeof n === "number" && !Number.isNaN(n));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

// Weighted blend that ignores null subscores and renormalizes the weights.
function blend(parts: Array<[number | null, number]>): { score: number; has: boolean } {
  let sum = 0;
  let wsum = 0;
  for (const [val, w] of parts) {
    if (val === null) continue;
    sum += clamp(val) * w;
    wsum += w;
  }
  if (wsum === 0) return { score: 0, has: false };
  return { score: clamp(sum / wsum), has: true };
}

type Bundle = {
  reports: Doc<"dailyReports">[];
  health: Doc<"healthLogs">[];
  finance: Doc<"financeLogs">[];
  education: Doc<"educationLogs">[];
  growth: Doc<"growthItems">[];
  projects: Doc<"projects">[];
  projectUpdates: Doc<"projectUpdates">[];
  goalsSummary: Record<string, { total: number; completed: number }>;
  affirmations: Doc<"affirmationSessions">[];
  ritualLogs: Doc<"ritualLogs">[];
  ritualsCount: number;
  insights: Doc<"aiInsights">[];
  today: string;
};

type AreaResult = { score: number; needsData: boolean; factors: { label: string; value: number | string }[] };

function inWindow(date: string, startStr: string, endStr: string) {
  return date >= startStr && date <= endStr && isDay(date);
}

function computeArea(key: AreaKey, b: Bundle, endMs: number, windowDays: number): AreaResult {
  const endStr = dayStr(endMs);
  const startStr = dayStr(endMs - (windowDays - 1) * DAY);
  const factors: { label: string; value: number | string }[] = [];

  if (key === "execution") {
    const reportDates = new Set(
      b.reports
        .filter((r) => inWindow(r.date, startStr, endStr) && hasReflection(r.responses))
        .map((r) => r.date),
    );
    const reportRate = (reportDates.size / windowDays) * 100;
    const rLogs = b.ritualLogs.filter((l) => inWindow(l.date, startStr, endStr));
    let ritualRate: number | null = null;
    if (b.ritualsCount > 0 && rLogs.length > 0) {
      ritualRate =
        (rLogs.reduce((a, l) => a + Math.min(l.completedIds.length / b.ritualsCount, 1), 0) / rLogs.length) *
        100;
    }
    let solved = 0;
    for (const r of b.reports) {
      if (!inWindow(r.date, startStr, endStr)) continue;
      const ps = (r.responses?.problemsSolvedToday ?? []) as string[];
      solved += ps.filter((s) => s && s.trim()).length;
    }
    const problemScore = !reportDates.size ? null : Math.min(solved / (windowDays * 0.4), 1) * 100;
    const { score, has } = blend([
      [reportDates.size ? reportRate : null, 0.55],
      [ritualRate, 0.3],
      [problemScore, 0.15],
    ]);
    factors.push({ label: "Report consistency", value: Math.round(reportRate) });
    if (ritualRate !== null) factors.push({ label: "Rituals kept", value: Math.round(ritualRate) });
    factors.push({ label: "Problems solved", value: solved });
    return { score, needsData: !has || (reportDates.size === 0 && rLogs.length === 0), factors };
  }

  if (key === "goals") {
    if (endStr !== b.today) return { score: 0, needsData: true, factors };
    let total = 0;
    let completed = 0;
    let coverage = 0;
    for (const cat of Object.keys(b.goalsSummary)) {
      const s = b.goalsSummary[cat];
      total += s.total;
      completed += s.completed;
      if (s.total > 0) coverage++;
    }
    if (total === 0) return { score: 0, needsData: true, factors: [{ label: "Active goals", value: 0 }] };
    const completion = (completed / total) * 100;
    const coverageScore = (coverage / 4) * 100;
    const score = clamp(completion * 0.7 + coverageScore * 0.3);
    factors.push({ label: "Goals completed", value: `${completed}/${total}` });
    factors.push({ label: "Horizons covered", value: `${coverage}/4` });
    return { score, needsData: false, factors };
  }

  if (key === "health") {
    const logs = b.health.filter((l) => inWindow(l.date, startStr, endStr));
    if (logs.length === 0)
      return { score: 0, needsData: true, factors: [{ label: "Days logged", value: 0 }] };
    const sleep = avg(logs.map((l) => l.sleepHours).filter((x) => x != null));
    const sleepScore = sleep === null ? null : clamp(100 - Math.abs(sleep - 8) * 16);
    const exMin = avg(logs.map((l) => l.exerciseMinutes).filter((x) => x != null));
    const exScore = exMin === null ? null : Math.min(exMin / 21, 1) * 100; // ~150 min/wk
    const nutrition = avg(logs.map((l) => l.nutrition).filter((x) => x != null));
    const nutScore = nutrition === null ? null : nutrition * 10;
    const energy = avg(logs.map((l) => l.energy).filter((x) => x != null));
    const enScore = energy === null ? null : energy * 10;
    const water = avg(logs.map((l) => l.water).filter((x) => x != null));
    const waterScore = water === null ? null : Math.min(water / 8, 1) * 100;
    const { score, has } = blend([
      [sleepScore, 0.3],
      [exScore, 0.25],
      [nutScore, 0.2],
      [enScore, 0.15],
      [waterScore, 0.1],
    ]);
    if (sleep !== null) factors.push({ label: "Avg sleep", value: Math.round(sleep * 10) / 10 });
    if (exMin !== null) factors.push({ label: "Avg exercise (min)", value: Math.round(exMin) });
    if (nutrition !== null) factors.push({ label: "Avg. nutrition", value: Math.round(nutrition * 10) / 10 });
    if (water !== null) factors.push({ label: "Avg. glasses of water", value: Math.round(water * 10) / 10 });
    if (energy !== null) factors.push({ label: "Avg energy", value: Math.round(energy * 10) / 10 });
    return { score, needsData: !has, factors };
  }

  if (key === "finance") {
    const logs = b.finance.filter((l) => inWindow(l.date, startStr, endStr));
    if (logs.length === 0) return { score: 0, needsData: true, factors: [{ label: "Snapshots", value: 0 }] };
    const newest = logs.reverse();
    const savingsRate = newest.map(savingsFraction).find((n) => n !== null) ?? null;
    const cashFlow = newest.find((l) => l.income != null && l.income > 0 && l.spending != null);
    const income = cashFlow?.income;
    const spending = cashFlow?.spending;
    const savingsScore = savingsRate === null ? null : Math.min(savingsRate / 0.2, 1) * 100;
    const disciplineScore =
      income != null && income > 0 && spending != null
        ? spending <= income
          ? 100
          : clamp(100 - ((spending - income) / income) * 100)
        : null;
    const stress = newest.find((l) => l.financialStress != null)?.financialStress;
    const stressScore = stress == null ? null : ((10 - stress) / 9) * 100;
    const { score, has } = blend([
      [savingsScore, 0.5],
      [disciplineScore, 0.25],
      [stressScore, 0.25],
    ]);
    if (savingsRate !== null)
      factors.push({ label: "Savings rate", value: `${Math.round(savingsRate * 100)}%` });
    if (stress != null) factors.push({ label: "Financial stress", value: stress });
    return { score, needsData: !has, factors };
  }

  if (key === "emotional") {
    const logs = b.health.filter((l) => inWindow(l.date, startStr, endStr));
    const mood = avg(logs.map((l) => l.mood).filter((x) => x != null));
    const moodScore = mood === null ? null : mood * 10;
    const stress = avg(logs.map((l) => l.stress).filter((x) => x != null));
    const stressScore = stress === null ? null : ((10 - stress) / 9) * 100;
    const affDates = new Set(
      b.affirmations.filter((s) => inWindow(s.date, startStr, endStr) && s.rounds >= 5).map((s) => s.date),
    );
    const affScore = b.affirmations.some((s) => inWindow(s.date, startStr, endStr))
      ? (affDates.size / windowDays) * 100
      : null;
    const { score, has } = blend([
      [moodScore, 0.4],
      [stressScore, 0.3],
      [affScore, 0.3],
    ]);
    if (mood !== null) factors.push({ label: "Avg mood", value: Math.round(mood * 10) / 10 });
    if (stress !== null) factors.push({ label: "Avg stress", value: Math.round(stress * 10) / 10 });
    factors.push({ label: "Affirmation days", value: affDates.size });
    return { score, needsData: !has, factors };
  }

  // progress
  {
    const snapshots = new Map<string, number>();
    const updates = b.projectUpdates.filter((u) => inWindow(u.date, startStr, endStr));
    for (const u of [...updates].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)) {
      snapshots.set(u.projectId, u.progress);
    }
    const projectValues =
      endStr === b.today
        ? b.projects.filter((p) => !p.archived).map((p) => p.progress)
        : Array.from(snapshots.values());
    const projAvg = avg(projectValues);
    const projMomentum =
      projectValues.length || updates.length ? Math.min(updates.length / (windowDays * 0.25), 1) * 100 : null;
    const education = b.education.filter((e) => inWindow(e.date, startStr, endStr));
    const eduMin = education.reduce((a, e) => a + e.minutes, 0);
    const eduScore = education.length ? Math.min(eduMin / (windowDays * 20), 1) * 100 : null;
    const growthScore =
      endStr === b.today ? avg(b.growth.filter((g) => g.status === "active").map((g) => g.progress)) : null;
    const momentum = b.insights.find((i) => inWindow(i.weekStartDate, startStr, endStr))?.scores?.momentum;
    const momScore = momentum == null ? null : (momentum + 100) / 2;
    const { score, has } = blend([
      [projAvg, 0.3],
      [projMomentum, 0.2],
      [eduScore, 0.2],
      [growthScore, 0.2],
      [momScore, 0.1],
    ]);
    if (projAvg !== null) factors.push({ label: "Project progress", value: `${Math.round(projAvg)}%` });
    factors.push({ label: "Updates logged", value: updates.length });
    if (eduScore !== null) factors.push({ label: "Learning (min)", value: Math.round(eduMin) });
    return {
      score,
      needsData: !has,
      factors,
    };
  }
}

function compositeOf(areas: Record<AreaKey, AreaResult>) {
  const present = AREA_KEYS.filter((k) => !areas[k].needsData);
  if (present.length === 0) return null;
  return clamp(present.reduce((a, k) => a + areas[k].score, 0) / present.length);
}

const creditScale = (composite: number) => Math.round(300 + (composite / 100) * 550);

async function loadBundle(
  ctx: QueryCtx,
  userId: Id<"users">,
  lookbackDays: number,
  now: number,
): Promise<Bundle> {
  const cutoff = dayStr(now - lookbackDays * DAY);
  const [
    reports,
    health,
    finance,
    education,
    growth,
    projects,
    projectUpdates,
    affirmations,
    ritualLogs,
    rituals,
    insights,
  ] = await Promise.all([
    ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", cutoff))
      .collect(),
    ctx.db
      .query("healthLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", cutoff))
      .collect(),
    ctx.db
      .query("financeLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", cutoff))
      .collect(),
    ctx.db
      .query("educationLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", cutoff))
      .collect(),
    ctx.db
      .query("growthItems")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect(),
    ctx.db
      .query("projects")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect(),
    ctx.db
      .query("projectUpdates")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", cutoff))
      .collect(),
    ctx.db
      .query("affirmationSessions")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", cutoff))
      .collect(),
    ctx.db
      .query("ritualLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", cutoff))
      .collect(),
    ctx.db
      .query("rituals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect(),
    ctx.db
      .query("aiInsights")
      .withIndex("by_user_week", (q) => q.eq("userId", userId).gte("weekStartDate", cutoff))
      .collect(),
  ]);

  const today = dayStr(now);
  const periodByCat = goalPeriods(today);
  const goalsSummary: Record<string, { total: number; completed: number }> = {};
  for (const cat of Object.keys(periodByCat) as GoalCategory[]) {
    const goals = await ctx.db
      .query("goals")
      .withIndex("by_user_category_period", (q) =>
        q.eq("userId", userId).eq("category", cat).eq("periodKey", periodByCat[cat]),
      )
      .collect();
    goalsSummary[cat] = { total: goals.length, completed: goals.filter((g) => g.completed).length };
  }

  const scored = insights
    .filter((i) => i.scores?.momentum != null)
    .sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate));

  return {
    reports,
    health,
    finance,
    education,
    growth,
    projects,
    projectUpdates,
    goalsSummary,
    affirmations,
    ritualLogs,
    ritualsCount: rituals.length,
    insights: scored,
    today,
  };
}

export const getCurrent = query({
  args: { userId: v.id("users"), windowDays: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;

    const windowDays = Math.min(Math.max(1, Math.trunc(args.windowDays ?? 14)), 90);
    const now = Date.parse(dayInZone(Date.now(), user.timezone ?? "UTC") + "T12:00:00Z");
    const b = await loadBundle(ctx, args.userId, windowDays * 2 + 7, now);
    const prevEnd = now - windowDays * DAY;

    const areas = {} as Record<AreaKey, AreaResult>;
    const prevAreas = {} as Record<AreaKey, AreaResult>;
    for (const k of AREA_KEYS) {
      areas[k] = computeArea(k, b, now, windowDays);
      prevAreas[k] = computeArea(k, b, prevEnd, windowDays);
    }
    const composite = compositeOf(areas);
    const common = AREA_KEYS.filter((k) => !areas[k].needsData && !prevAreas[k].needsData);
    const trend = avg(common.map((k) => areas[k].score - prevAreas[k].score));

    return {
      windowDays,
      composite: composite === null ? null : Math.round(composite),
      credit: composite === null ? null : creditScale(composite),
      compositeTrend: trend === null ? null : Math.round(trend),
      areas: AREA_KEYS.map((k) => ({
        key: k,
        score: Math.round(areas[k].score),
        needsData: areas[k].needsData,
        trend:
          areas[k].needsData || prevAreas[k].needsData
            ? null
            : Math.round(areas[k].score - prevAreas[k].score),
        factors: areas[k].factors,
      })),
    };
  },
});

export const getSeries = query({
  args: { userId: v.id("users"), days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];

    const days = Math.min(Math.max(1, Math.trunc(args.days ?? 30)), 120);
    const windowDays = 14;
    const now = Date.parse(dayInZone(Date.now(), user.timezone ?? "UTC") + "T12:00:00Z");
    const b = await loadBundle(ctx, args.userId, days + windowDays + 7, now);

    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const endMs = now - i * DAY;
      const areas = {} as Record<AreaKey, AreaResult>;
      for (const k of AREA_KEYS) areas[k] = computeArea(k, b, endMs, windowDays);
      const composite = compositeOf(areas);
      out.push({
        date: dayStr(endMs),
        label: new Date(endMs).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        composite: composite === null ? null : Math.round(composite),
        health: areas.health.needsData ? null : Math.round(areas.health.score),
        goals: areas.goals.needsData ? null : Math.round(areas.goals.score),
        finance: areas.finance.needsData ? null : Math.round(areas.finance.score),
        emotional: areas.emotional.needsData ? null : Math.round(areas.emotional.score),
        progress: areas.progress.needsData ? null : Math.round(areas.progress.score),
        execution: areas.execution.needsData ? null : Math.round(areas.execution.score),
      });
    }
    return out;
  },
});
