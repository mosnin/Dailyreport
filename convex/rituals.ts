import { titleField } from "../lib/practice";
import { isDay } from "../lib/progress";
import { requireOwner } from "./ownership";
import type { Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

async function ownRitual(ctx: QueryCtx, id: Id<"rituals">) {
  const ritual = await ctx.db.get("rituals", id);
  if (!ritual) throw new Error("Ritual unavailable");
  await requireOwner(ctx, ritual.userId);
  return ritual;
}

export const list = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    await requireOwner(ctx, userId);
    const all = await ctx.db
      .query("rituals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return all.sort((a, b) => a.order - b.order);
  },
});

export const add = mutation({
  args: { userId: v.id("users"), title: v.string() },
  handler: async (ctx, { userId, title }) => {
    await requireOwner(ctx, userId);
    const existing = await ctx.db
      .query("rituals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return ctx.db.insert("rituals", {
      userId,
      title: titleField(title),
      order: Math.max(-1, ...existing.map((r) => r.order)) + 1,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: { ritualId: v.id("rituals"), title: v.string(), expectedTitle: v.optional(v.string()) },
  handler: async (ctx, { ritualId, title, expectedTitle }) => {
    const ritual = await ownRitual(ctx, ritualId);
    if (expectedTitle !== undefined && expectedTitle !== ritual.title)
      throw Error("This ritual changed in another tab.");
    await ctx.db.patch(ritualId, { title: titleField(title) });
  },
});

export const remove = mutation({
  args: { ritualId: v.id("rituals"), expectedTitle: v.optional(v.string()) },
  handler: async (ctx, { ritualId, expectedTitle }) => {
    const ritual = await ownRitual(ctx, ritualId);
    if (expectedTitle !== undefined && expectedTitle !== ritual.title)
      throw Error("This ritual changed in another tab.");
    await ctx.db.delete(ritualId);
  },
});

export const reorder = mutation({
  args: { orderedIds: v.array(v.id("rituals")), expectedOrder: v.optional(v.array(v.id("rituals"))) },
  handler: async (ctx, { orderedIds, expectedOrder }) => {
    if (!orderedIds.length) return;
    const { userId } = await ownRitual(ctx, orderedIds[0]);
    const own = await ctx.db
      .query("rituals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const ids = own.sort((a, b) => a.order - b.order).map((r) => r._id);
    if (
      orderedIds.length !== ids.length ||
      new Set(orderedIds).size !== ids.length ||
      orderedIds.some((id) => !ids.includes(id)) ||
      (expectedOrder && (expectedOrder.length !== ids.length || ids.some((id, i) => expectedOrder[i] !== id)))
    )
      throw Error("The list has changed. Check the order and try again.");
    await Promise.all(orderedIds.map((id, i) => ctx.db.patch(id, { order: i })));
  },
});

export const getLog = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, { userId, date }) => {
    await requireOwner(ctx, userId);
    return ctx.db
      .query("ritualLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .unique();
  },
});

export const toggle = mutation({
  args: {
    userId: v.id("users"),
    date: v.string(),
    ritualId: v.id("rituals"),
    completed: v.optional(v.boolean()),
  },
  handler: async (ctx, { userId, date, ritualId, completed }) => {
    if (!isDay(date)) throw Error("Choose a valid date.");
    const ritual = await ownRitual(ctx, ritualId);
    if (ritual.userId !== userId) throw new Error("Unauthorized");
    const log = await ctx.db
      .query("ritualLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .unique();

    const ids = new Set(log?.completedIds ?? []);
    if (completed === ids.has(ritualId)) return;
    if (completed ?? !ids.has(ritualId)) ids.add(ritualId);
    else ids.delete(ritualId);
    const rows = await ctx.db
      .query("rituals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const prior = log?.items ?? [];
    const present = new Set<string>(rows.map((r) => r._id));
    const items = rows.sort((a, b) => a.order - b.order).map((r) => ({ id: String(r._id), title: r.title }));
    for (const previous of prior) if (!present.has(previous.id) && ids.has(previous.id)) items.push(previous);
    const changes = { completedIds: [...ids], items };
    if (log) await ctx.db.patch(log._id, changes);
    else await ctx.db.insert("ritualLogs", { userId, date, ...changes });
  },
});

export const getCalendarData = query({
  args: { userId: v.id("users"), year: v.number(), month: v.number() },
  handler: async (ctx, { userId, year, month }) => {
    await requireOwner(ctx, userId);
    const rituals = await ctx.db
      .query("rituals")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const totalRituals = rituals.length;

    const padded = String(month + 1).padStart(2, "0");
    const startDate = `${year}-${padded}-01`;
    const nextMonth = month === 11 ? `${year + 1}-01-01` : `${year}-${String(month + 2).padStart(2, "0")}-01`;

    const logs = await ctx.db
      .query("ritualLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).gte("date", startDate).lt("date", nextMonth))
      .collect();

    const result: Record<string, { total: number; completed: number; practice?: boolean }> = {};
    for (const log of logs) {
      result[log.date] = {
        total: log.items?.length ?? Math.max(totalRituals, log.completedIds.length),
        completed: log.completedIds.length,
      };
    }
    const [rounds, scenes] = await Promise.all([
      ctx.db.query("affirmationSessions").withIndex("by_user_date", q =>
        q.eq("userId", userId).gte("date", startDate).lt("date", nextMonth)).collect(),
      ctx.db.query("visualizations").withIndex("by_user_date", q =>
        q.eq("userId", userId).gte("date", startDate).lt("date", nextMonth)).collect(),
    ]);
    const mark = (day: string) => {
      const recorded = result[day] ?? {total: 0, completed: 0};
      result[day] = {...recorded, practice: true};
    };
    for (const r of rounds) if (r.rounds > 0) mark(r.date);
    for (const r of scenes) if (r.completedIndexes.length || r.rehearsals?.length) mark(r.date);
    return result;
  },
});
