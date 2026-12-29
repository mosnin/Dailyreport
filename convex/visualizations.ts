import { requireOwner } from "./ownership";
import { isDay } from "../lib/progress";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const getForDate = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return ctx.db
      .query("visualizations")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique();
  },
});

// A user-written vision can be rehearsed without a model or an API key.
// Keep these snapshots outside generated scenarios so replacing that set
// never invalidates a recorded practice or moves a generated scene’s index.
export const rehearse = mutation({
  args: { userId: v.id("users"), date: v.string(), dreamId: v.id("dreams"), expectedTitle: v.string() },
  handler: async (ctx, { userId, date, dreamId, expectedTitle }) => {
    await requireOwner(ctx, userId);
    if (!isDay(date)) throw Error("Choose a date.");
    const dream = await ctx.db.get("dreams", dreamId);
    if (!dream || dream.userId !== userId || dream.title !== expectedTitle)
      throw Error("Reopen this vision to start again.");
    const viz = await ctx.db
      .query("visualizations")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .unique();
    const rehearsals = viz?.rehearsals ?? [];
    if (rehearsals.some((r) => r.dreamId === dreamId)) return;
    const next = [...rehearsals, { dreamId, title: dream.title }];
    if (viz) await ctx.db.patch(viz._id, { rehearsals: next });
    else
      await ctx.db.insert("visualizations", {
        userId,
        date,
        rehearsals: next,
        scenarios: [],
        completedIndexes: [],
        generatedAt: 0,
      });
  },
});

export const markCompleted = mutation({
  args: { vizId: v.id("visualizations"), index: v.number(), generatedAt: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const viz = await ctx.db.get(args.vizId);
    if (!viz) throw Error("Visualization unavailable");
    const user = await ctx.db.get(viz.userId);
    if (!user || user.authId !== identity.subject) throw new Error("Unauthorized");
    if (
      !Number.isInteger(args.index) ||
      args.index < 0 ||
      args.index >= viz.scenarios.length ||
      (args.generatedAt !== undefined && viz.generatedAt !== args.generatedAt)
    )
      throw Error("This visualization has changed");
    if (!viz.completedIndexes.includes(args.index)) {
      await ctx.db.patch(args.vizId, {
        completedIndexes: [...viz.completedIndexes, args.index],
      });
    }
  },
});
