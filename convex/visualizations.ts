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
      .withIndex("by_user_date", (q) =>
        q.eq("userId", args.userId).eq("date", args.date)
      )
      .unique();
  },
});

export const markCompleted = mutation({
  args: { vizId: v.id("visualizations"), index: v.number(), generatedAt:v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const viz = await ctx.db.get(args.vizId);
    if (!viz) throw Error("Visualization unavailable");
    const user = await ctx.db.get(viz.userId);
    if (!user || user.authId !== identity.subject) throw new Error("Unauthorized");
    if (!Number.isInteger(args.index) || args.index < 0 || args.index >= viz.scenarios.length
      || (args.generatedAt !== undefined && viz.generatedAt !== args.generatedAt))
      throw Error("This visualization has changed");
    if (!viz.completedIndexes.includes(args.index)) {
      await ctx.db.patch(args.vizId, {
        completedIndexes: [...viz.completedIndexes, args.index],
      });
    }
  },
});
