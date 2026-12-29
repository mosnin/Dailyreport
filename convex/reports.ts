import { collectText, finder, type Matches } from "../lib/find";
import { hasReflection, isDay, shiftDay } from "../lib/progress";
import { requireOwner } from "./ownership";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

// Browser and agent writes use the same upsert and optional AI jobs.
export async function saveDaily(ctx: MutationCtx, args: {
  userId: Id<"users">; date: string; responses: Record<string, unknown>;
  expectedSubmittedAt?: number | null;
}) {
  const existing = await ctx.db
    .query("dailyReports")
    .withIndex("by_user_date", (q) =>
      q.eq("userId", args.userId).eq("date", args.date)
    )
    .unique();

  if (args.expectedSubmittedAt !== undefined && args.expectedSubmittedAt !== (existing?.submittedAt ?? null)) {
    throw new Error("Report changed. Review the latest version before saving.");
  }
  const submittedAt = Math.max(Date.now(), (existing?.submittedAt ?? 0) + 1);
  let reportId;
  if (existing) {
    await ctx.db.patch(existing._id, {
      responses: args.responses,
      submittedAt,
      embedding: undefined,
    });
    reportId = existing._id;
  } else {
    reportId = await ctx.db.insert("dailyReports", {
      userId: args.userId,
      date: args.date,
      responses: args.responses,
      submittedAt,
    });
  }

  // Applies equally to browser and scoped MCP writes, including migrated users.
  if ((await ctx.db.get("users",args.userId))?.automaticAI !== true) return { reportId, submittedAt };
  await ctx.scheduler.runAfter(0, internal.ai.embedDailyReport, {
    reportId,
  });

  const d = new Date(args.date + "T12:00:00");
  const mondayOffset = (d.getDay() + 6) % 7;
  const monday = new Date(d);
  monday.setDate(d.getDate() - mondayOffset);
  const weekStartDate = monday.toISOString().split("T")[0];
  await ctx.scheduler.runAfter(0, internal.ai.generateWeeklyInsight, {
    userId: args.userId,
    weekStartDate,
  });

  return { reportId, submittedAt };
}

export const submitDaily = mutation({
  args: {
    userId: v.id("users"),
    date: v.string(),
    responses: v.any(),
    expectedSubmittedAt: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    const result = await saveDaily(ctx, args);
    // Keep the original return type for existing clients.
    return args.expectedSubmittedAt === undefined ? result.reportId : result;
  },
});

export const submitWeekly = mutation({
  args: {
    userId: v.id("users"),
    weekStartDate: v.string(),
    responses: v.any(),
    expectedSubmittedAt: v.optional(v.union(v.number(),v.null())),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);

    const existing = await ctx.db
      .query("weeklyReports")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).eq("weekStartDate", args.weekStartDate)
      )
      .unique();

    if (args.expectedSubmittedAt !== undefined && args.expectedSubmittedAt !== (existing?.submittedAt ?? null))
      throw Error("This review changed in another session. Compare it before saving.");
    const submittedAt=Math.max(Date.now(),(existing?.submittedAt ?? 0)+1);
    let reportId;
    if (existing) {
      await ctx.db.patch(existing._id, {
        responses: args.responses,
        submittedAt,
        embedding: undefined,
      });
      reportId = existing._id;
    } else {
      reportId = await ctx.db.insert("weeklyReports", {
        userId: args.userId,
        weekStartDate: args.weekStartDate,
        responses: args.responses,
        submittedAt,
      });
    }

    const result=args.expectedSubmittedAt===undefined ? reportId : {reportId,submittedAt};
    if ((await ctx.db.get("users",args.userId))?.automaticAI !== true) return result;
    await ctx.scheduler.runAfter(0, internal.ai.embedWeeklyReport, {
      reportId,
    });
    await ctx.scheduler.runAfter(0, internal.ai.generateWeeklyInsight, {
      userId: args.userId,
      weekStartDate: args.weekStartDate,
    });

    return result;
  },
});

export const getDailyReport = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;

    return await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", args.userId).eq("date", args.date)
      )
      .unique();
  },
});

export const getWeeklyReport = query({
  args: { userId: v.id("users"), weekStartDate: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;

    return await ctx.db
      .query("weeklyReports")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).eq("weekStartDate", args.weekStartDate)
      )
      .unique();
  },
});

export const getCalendarData = query({
  args: { userId: v.id("users"), year: v.number(), month: v.number() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { daily: {}, weekly: {} };
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return { daily: {}, weekly: {} };

    // Fetch a ±8-day window around the queried month to cover calendar padding
    // (month is 0-indexed from the client)
    const windowStart = new Date(args.year, args.month, -7);
    const windowEnd = new Date(args.year, args.month + 1, 8);
    const startStr = windowStart.toISOString().split("T")[0];
    const endStr = windowEnd.toISOString().split("T")[0];

    const dailyReports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", args.userId).gte("date", startStr).lte("date", endStr)
      )
      .collect();

    const weeklyReports = await ctx.db
      .query("weeklyReports")
      .withIndex("by_user_week", (q) =>
        q.eq("userId", args.userId).gte("weekStartDate", startStr).lte("weekStartDate", endStr)
      )
      .collect();

    const dailyMap: Record<string, boolean> = {};
    for (const r of dailyReports) {
      if (hasReflection(r.responses)) dailyMap[r.date] = true;
    }

    const weeklyMap: Record<string, boolean> = {};
    for (const r of weeklyReports) {
      weeklyMap[r.weekStartDate] = true;
    }

    return { daily: dailyMap, weekly: weeklyMap, userCreatedAt: user.createdAt };
  },
});

export const energyEntries = query({
  args: { userId:v.id("users") },
  handler: async (ctx,{userId}) => {
    await requireOwner(ctx,userId);
    const rows = await ctx.db.query("dailyReports").withIndex("by_user_date",q=>q.eq("userId",userId))
      .order("desc").take(90);
    return rows.flatMap(r=>{
      const note:unknown = r.responses?.emotionalDrain;
      return typeof note === "string" && note.trim() ? [{date:r.date,note:note.trim()}] : [];
    });
  },
});

export const getRecentReports = query({
  args: { userId: v.id("users"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];

    const limit = args.limit ?? 10;
    return await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(limit);
  },
});

export const getPeopleInsights = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;

    const reports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(180);

    const personMap = new Map<string, { name: string; count: number; goalRelatedCount: number; lastSeen: string; noteCount: number }>();
    const recentPeople: { name: string; date: string; goalRelated: boolean | null }[] = [];

    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0];
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0];

    for (const report of reports) {
      const people = (report.responses as any)?.peopleMetToday ?? [];
      for (const p of people) {
        if (!p.name?.trim()) continue;
        const key = p.name.toLowerCase().trim();
        const existing = personMap.get(key) ?? { name: p.name, count: 0, goalRelatedCount: 0, lastSeen: report.date, noteCount: 0 };
        existing.count++;
        if (p.goalRelated === true) existing.goalRelatedCount++;
        if (p.notes?.trim()) existing.noteCount++;
        personMap.set(key, existing);
        if (report.date >= sevenDaysAgo) {
          recentPeople.push({ name: p.name, date: report.date, goalRelated: p.goalRelated ?? null });
        }
      }
    }

    const allPeople = Array.from(personMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 20)
      .map((p) => ({
        ...p,
        goalAlignmentPct: p.count > 0 ? Math.round((p.goalRelatedCount / p.count) * 100) : 0,
      }));

    const uniqueThisMonth = new Set(
      reports
        .filter((r) => r.date >= monthStart)
        .flatMap((r) =>
          ((r.responses as any)?.peopleMetToday ?? [])
            .map((p: any) => p.name?.toLowerCase().trim())
            .filter(Boolean)
        )
    ).size;

    return {
      allPeople,
      recentPeople: recentPeople.slice(0, 15),
      uniqueThisMonth,
      totalUnique: personMap.size,
    };
  },
});

export const getYearSubmissions = query({
  args: { userId: v.id("users"), year: v.number() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];

    const startStr = `${args.year}-01-01`;
    const endStr = `${args.year}-12-31`;

    const reports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", args.userId).gte("date", startStr).lte("date", endStr)
      )
      .collect();

    return reports.filter(r => hasReflection(r.responses)).map((r) => r.date);
  },
});

export const patchToday = mutation({
  args: {
    userId: v.id("users"),
    field: v.union(v.literal("tomorrowPlan"), v.literal("dayActivity")),
    value: v.string(),
    date: v.optional(v.string()), // client passes YYYY-MM-DD in user's local timezone
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    // Prefer client-provided date to avoid UTC vs local timezone mismatch
    const today = args.date ?? new Date().toISOString().split("T")[0];
    const existing = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", args.userId).eq("date", today)
      )
      .unique();
    const responses = { ...((existing?.responses ?? {}) as Record<string, unknown>) };
    responses[args.field] = args.value;
    if (existing) {
      await ctx.db.patch(existing._id, {
        responses,
        submittedAt: Date.now(),
        embedding: undefined, // reset so search re-embeds updated content
      });
    } else {
      await ctx.db.insert("dailyReports", {
        userId: args.userId,
        date: today,
        responses,
        submittedAt: Date.now(),
      });
    }
  },
});

export const addProblemToToday = mutation({
  args: {
    userId: v.id("users"),
    title: v.string(),
    date: v.optional(v.string()), // client passes YYYY-MM-DD in user's local timezone
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    const today = args.date ?? new Date().toISOString().split("T")[0];
    const existing = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) =>
        q.eq("userId", args.userId).eq("date", today)
      )
      .unique();
    const responses = { ...((existing?.responses ?? {}) as Record<string, unknown>) };
    const problems = (
      (responses.problemsToSolve ?? []) as Array<{ id: string; title: string; solutions: string[] }>
    ).concat([{ id: crypto.randomUUID(), title: args.title, solutions: [] }]);
    responses.problemsToSolve = problems;
    if (existing) {
      await ctx.db.patch(existing._id, {
        responses,
        submittedAt: Date.now(),
        embedding: undefined,
      });
    } else {
      await ctx.db.insert("dailyReports", {
        userId: args.userId,
        date: today,
        responses,
        submittedAt: Date.now(),
      });
    }
  },
});

// Date windows keep report text and embedding fields server-side. A seek on
// each index skips gaps when an older account has only a few saved months.
export const findEntries = query({
  args: {userId:v.id("users"), text:v.string(), through:v.string(), first:v.boolean()},
  handler:async(ctx,{userId,text,through,first}):Promise<Matches>=>{
    await requireOwner(ctx,userId);
    if (!isDay(through)) throw Error("Invalid search window");
    const from=shiftDay(through,-59);
    const {consider,hits}=finder(text);
    const [daily,weekly,notes,trackers,priorDaily,priorWeekly,priorNote] = await Promise.all([
      ctx.db.query("dailyReports").withIndex("by_user_date",q=>q.eq("userId",userId)
        .gte("date",from).lte("date",through)).collect(),
      ctx.db.query("weeklyReports").withIndex("by_user_week",q=>q.eq("userId",userId)
        .gte("weekStartDate",from).lte("weekStartDate",through)).collect(),
      ctx.db.query("educationLogs").withIndex("by_user_date",q=>q.eq("userId",userId)
        .gte("date",from).lte("date",through)).collect(),
      first ? ctx.db.query("trackers").withIndex("by_user",q=>q.eq("userId",userId)).collect() : [],
      ctx.db.query("dailyReports").withIndex("by_user_date",q=>q.eq("userId",userId).lt("date",from)).order("desc").first(),
      ctx.db.query("weeklyReports").withIndex("by_user_week",q=>q.eq("userId",userId).lt("weekStartDate",from)).order("desc").first(),
      ctx.db.query("educationLogs").withIndex("by_user_date",q=>q.eq("userId",userId).lt("date",from)).order("desc").first(),
    ]);
    for (const r of daily) if (isDay(r.date)) consider("daily","Daily report","/reports/daily?date="+encodeURIComponent(r.date),collectText(r.responses),r.date);
    for (const r of weekly) if (isDay(r.weekStartDate)) consider("weekly","Weekly review","/reports/weekly?date="+encodeURIComponent(r.weekStartDate),collectText(r.responses),r.weekStartDate);
    for (const r of notes) if (isDay(r.date)) consider("note",r.skill,"/reports/education?entry="+encodeURIComponent(r._id),collectText([r.whatLearned,r.notes]),r.date);
    for (const t of trackers) if (!t.archived) consider("tracker",t.name,"/trackers/"+encodeURIComponent(t._id),collectText([t.description,t.fields.map(f=>f.label)]));
    const previous=[priorDaily?.date,priorWeekly?.weekStartDate,priorNote?.date]
      .filter((d):d is string=>!!d && isDay(d)).sort().at(-1) ?? null;
    return {hits,previous};
  },
});

// A report can refer to existing work without copying the entire journal
// into the form. Only the active profile's selected day or week is read.
export const reviewContext = query({
  args: { userId:v.id("users"), start:v.string(), weekly:v.boolean() },
  handler: async (ctx,{userId,start,weekly}) => {
    await requireOwner(ctx,userId);
    if (!isDay(start)) throw Error("Choose a report date.");
    const through=weekly ? shiftDay(start,6) : start;
    const previous=shiftDay(start,weekly ? -7 : -1);
    const [prior, daily, notes, logged] = await Promise.all([
      weekly
        ? ctx.db.query("weeklyReports").withIndex("by_user_week",q=>q.eq("userId",userId).eq("weekStartDate",previous)).first()
        : ctx.db.query("dailyReports").withIndex("by_user_date",q=>q.eq("userId",userId).eq("date",previous)).first(),
      weekly ? ctx.db.query("dailyReports").withIndex("by_user_date",q=>q.eq("userId",userId)
        .gte("date",start).lte("date",through)).collect() : [],
      ctx.db.query("educationLogs").withIndex("by_user_date",q=>q.eq("userId",userId)
        .gte("date",start).lte("date",through)).collect(),
      ctx.db.query("trackerEntries").withIndex("by_user_date",q=>q.eq("userId",userId)
        .gte("date",start).lte("date",through)).collect(),
    ]);
    const response=prior?.responses?.[weekly?"nextWeekPlan":"tomorrowPlan"];
    const summary=(v:unknown) => {
      const str=typeof v==="string" ? v.trim() : "";
      return str.length<=300 ? str : str.slice(0,299)+"…";
    };
    const trackers = new Map<string,number>();
    for (const entry of logged) trackers.set(entry.date,(trackers.get(entry.date) || 0)+1);
    return {
      previous, plan:summary(response),
      daily:daily.filter(r=>isDay(r.date) && hasReflection(r.responses)).map(r=>({
        date:r.date, text:summary(r.responses?.dayActivity || r.responses?.tomorrowPlan),
      })),
      sessions:notes.filter(r=>isDay(r.date)).map(r=>({
        id:r._id, date:r.date, title:r.skill, minutes:r.minutes, text:summary(r.whatLearned),
        topic:r.topicId ?? null,
      })),
      trackers:logged.length, loggedDays:trackers.size,
    };
  },
});
