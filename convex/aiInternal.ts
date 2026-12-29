import { requireOwner } from "./ownership";
import { isDay } from "../lib/progress";
import { internalQuery, internalMutation, query } from "./_generated/server";
import { v } from "convex/values";

export const getDailyReportInternal = internalQuery({
  args: { reportId: v.id("dailyReports") },
  handler: async (ctx, args) => ctx.db.get(args.reportId),
});

export const getWeeklyReportInternal = internalQuery({
  args: { reportId: v.id("weeklyReports") },
  handler: async (ctx, args) => ctx.db.get(args.reportId),
});

export const patchDailyEmbedding = internalMutation({
  args: { reportId: v.id("dailyReports"), embedding: v.array(v.float64()) },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.reportId, { embedding: args.embedding });
  },
});

export const patchWeeklyEmbedding = internalMutation({
  args: { reportId: v.id("weeklyReports"), embedding: v.array(v.float64()) },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.reportId, { embedding: args.embedding });
  },
});

export const getWeekReportsForInsight = internalQuery({
  args: { userId: v.id("users"), weekStartDate: v.string() },
  handler: async (ctx, args) => {
    const weekStart = new Date(args.weekStartDate);
    const daily = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split("T")[0];
      const report = await ctx.db
        .query("dailyReports")
        .withIndex("by_user_date", (q) =>
          q.eq("userId", args.userId).eq("date", dateStr)
        )
        .unique();
      if (report) daily.push(report);
    }
    const weekly = await ctx.db
      .query("weeklyReports")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).eq("weekStartDate", args.weekStartDate)
      )
      .unique();
    return { daily, weekly };
  },
});

const scoresShape = v.object({
  momentum: v.number(),
  execution: v.number(),
  wellbeing: v.number(),
  growth: v.number(),
});

export const saveInsight = internalMutation({
  args: {
    userId: v.id("users"),
    weekStartDate: v.string(),
    content: v.string(),
    scores: v.optional(scoresShape),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("aiInsights")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).eq("weekStartDate", args.weekStartDate)
      )
      .unique();
    const patch = {
      content: args.content,
      generatedAt: Date.now(),
      ...(args.scores ? { scores: args.scores } : {}),
    };
    if (existing) {
      await ctx.db.patch(existing._id, patch);
    } else {
      await ctx.db.insert("aiInsights", {
        userId: args.userId,
        weekStartDate: args.weekStartDate,
        ...patch,
      });
    }
  },
});

export const saveProgressScores = internalMutation({
  args: {
    userId: v.id("users"),
    weekStartDate: v.string(),
    scores: scoresShape,
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("aiInsights")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).eq("weekStartDate", args.weekStartDate)
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { scores: args.scores });
    } else {
      await ctx.db.insert("aiInsights", {
        userId: args.userId,
        weekStartDate: args.weekStartDate,
        content: "",
        scores: args.scores,
        generatedAt: Date.now(),
      });
    }
  },
});

export const getProgressHistoryInternal = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const insights = await ctx.db
      .query("aiInsights")
      .withIndex("by_user_week", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(4);
    return insights.reverse();
  },
});

export const getProgressHistory = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    const insights = await ctx.db
      .query("aiInsights")
      .withIndex("by_user_week", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(12);
    return insights.reverse();
  },
});

export const getLatestInsight = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return await ctx.db
      .query("aiInsights")
      .withIndex("by_user_week", (q) => q.eq("userId", args.userId))
      .order("desc")
      .first();
  },
});

export const backgroundEnabled = internalQuery({
  args: { userId:v.id("users") },
  handler: async (ctx,{userId}) => (await ctx.db.get("users",userId))?.automaticAI === true,
});

export const getUserStyles = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    return {
      affirmationStyle: user?.affirmationStyle ?? "grateful",
      affirmationCustomInstructions: user?.affirmationCustomInstructions ?? null,
      visualizationStyle: user?.visualizationStyle ?? "cinematic",
      visualizationCustomInstructions: user?.visualizationCustomInstructions ?? null,
    };
  },
});

export const getGoalsForVisualization = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    // Monday of current week
    const d = new Date(now);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    const week = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    const [allDreams, yearly, monthly, weekly] = await Promise.all([
      ctx.db.query("dreams").withIndex("by_user_category", (q) =>
        q.eq("userId", args.userId)
      ).collect(),
      ctx.db.query("goals").withIndex("by_user_category_period", (q) =>
        q.eq("userId", args.userId).eq("category", "yearly").eq("periodKey", year)
      ).collect(),
      ctx.db.query("goals").withIndex("by_user_category_period", (q) =>
        q.eq("userId", args.userId).eq("category", "monthly").eq("periodKey", month)
      ).collect(),
      ctx.db.query("goals").withIndex("by_user_category_period", (q) =>
        q.eq("userId", args.userId).eq("category", "weekly").eq("periodKey", week)
      ).collect(),
    ]);
    const dreamsByCategory: Record<string, string[]> = {
      financial: [],
      health: [],
      relationships: [],
      other: [],
    };
    for (const d of allDreams) {
      dreamsByCategory[d.category]?.push(d.title);
    }
    return {
      dreams: dreamsByCategory,
      yearly: yearly.filter((g) => !g.completed).map((g) => g.title),
      monthly: monthly.filter((g) => !g.completed).map((g) => g.title),
      weekly: weekly.filter((g) => !g.completed).map((g) => g.title),
    };
  },
});

export const getAllDreams = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const dreams = await ctx.db
      .query("dreams")
      .withIndex("by_user_category", (q) => q.eq("userId", args.userId))
      .collect();
    const byCategory: Record<string, string[]> = {
      financial: [],
      health: [],
      relationships: [],
      other: [],
    };
    for (const d of dreams) {
      byCategory[d.category]?.push(d.title);
    }
    return byCategory;
  },
});

export const getProblemsForVisualization = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const [reports, statuses] = await Promise.all([
      ctx.db
        .query("dailyReports")
        .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
        .order("desc")
        .take(7),
      ctx.db
        .query("problemStatuses")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect(),
    ]);
    const solvedTitles = new Set(
      statuses
        .filter((s) => s.solvedManually || s.aiResolved)
        .map((s) => s.problemTitle.trim().toLowerCase())
    );
    const seen = new Set<string>();
    const problems: string[] = [];
    for (const report of reports) {
      const responses = report.responses as Record<string, unknown>;
      if (Array.isArray(responses?.problemsToSolve)) {
        for (const p of responses.problemsToSolve as Array<{ title?: string }>) {
          const key = p.title?.trim().toLowerCase();
          if (key && !seen.has(key) && !solvedTitles.has(key)) {
            seen.add(key);
            problems.push(p.title!.trim());
          }
        }
      }
    }
    return problems.slice(0, 5);
  },
});

export const getVisualizationForDate = internalQuery({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    return ctx.db
      .query("visualizations")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", args.userId).eq("date", args.date)
      )
      .unique();
  },
});

export const saveVisualizationScenarios = internalMutation({
  args: {
    userId: v.id("users"),
    date: v.string(),
    scenarios: v.array(v.object({ title: v.string(), description: v.string() })),
    expectedGeneration: v.number(),
    expectedCompletions: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("visualizations")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", args.userId).eq("date", args.date)
      )
      .unique();
    if (!args.scenarios.length ||
        (existing?.generatedAt ?? 0) !== args.expectedGeneration ||
        (existing?.completedIndexes.length ?? 0) !== args.expectedCompletions) {
      throw Error("Today’s scenes have changed.");
    }
    if (existing) {
      await ctx.db.patch(existing._id, {
        scenarios: args.scenarios,
        completedIndexes: [],
        generatedAt: Math.max(Date.now(), existing.generatedAt + 1),
      });
    } else {
      await ctx.db.insert("visualizations", {
        userId: args.userId,
        date: args.date,
        scenarios: args.scenarios,
        completedIndexes: [],
        generatedAt: Date.now(),
      });
    }
  },
});

export const getRecentReportsForInsights = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const daily = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(30);
    const weekly = await ctx.db
      .query("weeklyReports")
      .withIndex("by_user_week", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(12);
    return { daily, weekly };
  },
});

export const getActiveGoalsForHealth = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = `${year}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const q = Math.ceil((now.getMonth() + 1) / 3);
    const quarter = `${year}-Q${q}`;
    const dayOfWeek = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7));
    const weekKey = monday.toISOString().split("T")[0];
    const periodKeys: Record<string, string> = {
      yearly: year,
      quarterly: quarter,
      monthly: month,
      weekly: weekKey,
    };

    const categories = ["yearly", "quarterly", "monthly", "weekly"] as const;
    const goals: { id: string; title: string; category: string }[] = [];
    for (const cat of categories) {
      const catGoals = await ctx.db
        .query("goals")
        .withIndex("by_user_category_period", (q) =>
          q.eq("userId", args.userId).eq("category", cat).eq("periodKey", periodKeys[cat])
        )
        .collect();
      goals.push(
        ...catGoals
          .filter((g) => !g.completed)
          .map((g) => ({ id: g._id, title: g.title, category: cat }))
      );
    }
    return goals;
  },
});

export const getRecentReportDatesForGoalHealth = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const reports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(7);
    return reports.map((r) => ({
      date: r.date,
      text: [
        (r.responses as Record<string, unknown>)?.dayActivity ?? "",
        (r.responses as Record<string, unknown>)?.tomorrowPlan ?? "",
        ...((r.responses as Record<string, unknown>)?.problemsSolvedToday as string[] ?? []),
        ...((r.responses as Record<string, unknown>)?.problemsToSolve as Array<{ title?: string }> ?? []).map(
          (p) => p.title ?? ""
        ),
      ]
        .join(" ")
        .toLowerCase(),
    }));
  },
});

export const getDailyBriefInternal = internalQuery({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) =>
    ctx.db
      .query("dailyBriefs")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique(),
});

export const saveDailyBrief = internalMutation({
  args: { userId: v.id("users"), date: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("dailyBriefs")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { content: args.content });
    } else {
      await ctx.db.insert("dailyBriefs", {
        userId: args.userId,
        date: args.date,
        content: args.content,
      });
    }
  },
});

export const getDailyBriefPublic = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return ctx.db
      .query("dailyBriefs")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique();
  },
});

export const getRecentReportsForEnergy = internalQuery({
  args: { userId: v.id("users"), limit: v.number() },
  handler: async (ctx, args) => {
    return ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(args.limit);
  },
});

export const getEnergyAnalysis = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return ctx.db
      .query("energyAnalysis")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .first();
  },
});

export const getEnergyAnalysisPublic = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return ctx.db
      .query("energyAnalysis")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .first();
  },
});

export const saveEnergyAnalysis = internalMutation({
  args: {
    userId: v.id("users"),
    dayScores: v.array(v.object({ date: v.string(), score: v.number(), keywords: v.array(v.string()) })),
    drainFactors: v.array(v.object({ factor: v.string(), count: v.number() })),
    rechargeFactors: v.array(v.object({ factor: v.string(), count: v.number() })),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("energyAnalysis")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    const data = {
      userId: args.userId,
      analyzedAt: Date.now(),
      dayScores: args.dayScores,
      drainFactors: args.drainFactors,
      rechargeFactors: args.rechargeFactors,
    };
    if (existing) {
      await ctx.db.patch(existing._id, data);
    } else {
      await ctx.db.insert("energyAnalysis", data);
    }
  },
});

export const getInspirationForDate = internalQuery({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) =>
    ctx.db
      .query("inspirations")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique(),
});

export const getInspirationForDatePublic = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return ctx.db
      .query("inspirations")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique();
  },
});

export const saveInspiration = internalMutation({
  args: {
    userId: v.id("users"),
    date: v.string(),
    expectedGeneration: v.number(),
    stories: v.array(v.object({ title: v.string(), principle: v.string(), story: v.string() })),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("inspirations")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique();
    if (!args.stories.length || (existing?.generatedAt ?? 0) !== args.expectedGeneration)
      throw Error("Today’s stories have changed.");
    if (existing) {
      await ctx.db.patch(existing._id, { stories: args.stories, generatedAt: Math.max(Date.now(), existing.generatedAt + 1) });
    } else {
      await ctx.db.insert("inspirations", {
        userId: args.userId,
        date: args.date,
        stories: args.stories,
        generatedAt: Date.now(),
      });
    }
  },
});

export const getWeekDraftInternal = internalQuery({
  args: { userId: v.id("users"), weekStartDate: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("weekDrafts")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).eq("weekStartDate", args.weekStartDate)
      )
      .unique();
  },
});

export const saveWeekDraft = internalMutation({
  args: {
    userId: v.id("users"),
    weekStartDate: v.string(),
    bullets: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("weekDrafts")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).eq("weekStartDate", args.weekStartDate)
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { bullets: args.bullets, generatedAt: Date.now() });
    } else {
      await ctx.db.insert("weekDrafts", {
        userId: args.userId,
        weekStartDate: args.weekStartDate,
        bullets: args.bullets,
        generatedAt: Date.now(),
      });
    }
  },
});

// Public query for the weekly report page to read the draft
export const getWeekDraftPublic = query({
  args: { userId: v.id("users"), weekStartDate: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return await ctx.db
      .query("weekDrafts")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).eq("weekStartDate", args.weekStartDate)
      )
      .unique();
  },
});


// The reading list needs dates and one short excerpt, never a batch of
// complete journal entries. Only the selected day's stories are fetched.
export const inspirationContext = query({
  args: { userId: v.id("users"), today: v.string() },
  handler: async (ctx, { userId, today }) => {
    await requireOwner(ctx, userId);
    if (!isDay(today)) throw Error("Choose a date.");
    const [history, reports] = await Promise.all([
      ctx.db.query("inspirations").withIndex("by_user_date", q =>
        q.eq("userId", userId).lt("date", today)).order("desc").take(90),
      ctx.db.query("dailyReports").withIndex("by_user_date", q =>
        q.eq("userId", userId).lt("date", today)).order("desc").take(30),
    ]);
    const latest = reports.find(r => typeof r.responses?.dayActivity === "string" && r.responses.dayActivity.trim());
    const activity = (latest?.responses?.dayActivity as string | undefined)?.trim() ?? "";
    return {
      dates: history.filter(row => row.stories.length && isDay(row.date)).map(row => row.date),
      past: latest ? { date: latest.date, text: activity.length > 320 ? activity.slice(0, 319) + "…" : activity } : null,
    };
  },
});
