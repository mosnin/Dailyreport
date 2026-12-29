import { goalPeriods, type GoalCategory } from "../lib/periods";
import { dayInZone } from "../lib/progress";
import { requireOwner } from "./ownership";
import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";

const CATEGORY = v.union(
  v.literal("yearly"),
  v.literal("quarterly"),
  v.literal("monthly"),
  v.literal("weekly"),
);

export const getCurrentSummary = query({
  args: { userId: v.id("users"), today: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;

    const periods = goalPeriods(args.today ?? dayInZone(Date.now(), user.timezone || "UTC"));
    const categories: GoalCategory[] = ["yearly", "quarterly", "monthly", "weekly"];
    const result: Record<string, { total: number; completed: number; periodKey: string }> = {};

    for (const category of categories) {
      const pk = periods[category];
      const goals = await ctx.db
        .query("goals")
        .withIndex("by_user_category_period", (q) =>
          q.eq("userId", args.userId).eq("category", category).eq("periodKey", pk),
        )
        .collect();
      result[category] = {
        total: goals.length,
        completed: goals.filter((g) => g.completed).length,
        periodKey: pk,
      };
    }

    return result;
  },
});

export const list = query({
  args: {
    userId: v.id("users"),
    category: CATEGORY,
    periodKey: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];

    return ctx.db
      .query("goals")
      .withIndex("by_user_category_period", (q) =>
        q.eq("userId", args.userId).eq("category", args.category).eq("periodKey", args.periodKey),
      )
      .order("asc")
      .collect();
  },
});

export const add = mutation({
  args: {
    userId: v.id("users"),
    category: CATEGORY,
    periodKey: v.string(),
    title: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    if (!args.title.trim()) throw Error("Enter a goal.");
    return ctx.db.insert("goals", {
      userId: args.userId,
      category: args.category,
      periodKey: args.periodKey,
      title: args.title.trim(),
      completed: false,
      createdAt: Date.now(),
    });
  },
});

export const toggle = mutation({
  args: { goalId: v.id("goals"), completed: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const goal = await ctx.db.get(args.goalId);
    if (!goal) throw Error("This goal no longer exists.");
    await requireOwner(ctx, goal.userId);
    await ctx.db.patch(args.goalId, { completed: args.completed ?? !goal.completed });
  },
});

export const updateTitle = mutation({
  args: { goalId: v.id("goals"), title: v.string(), expectedTitle: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const goal = await ctx.db.get(args.goalId);
    if (!goal) throw Error("This goal no longer exists.");
    await requireOwner(ctx, goal.userId);
    if (!args.title.trim()) throw Error("Enter a goal.");
    if (args.expectedTitle !== undefined && goal.title !== args.expectedTitle)
      throw Error("This goal changed.");
    await ctx.db.patch(args.goalId, { title: args.title.trim() });
  },
});

export const remove = mutation({
  args: { goalId: v.id("goals"), expectedTitle: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const goal = await ctx.db.get(args.goalId);
    if (!goal) throw Error("This goal no longer exists.");
    await requireOwner(ctx, goal.userId);
    if (args.expectedTitle !== undefined && goal.title !== args.expectedTitle)
      throw Error("This goal changed.");
    await ctx.db.delete(args.goalId);
  },
});

export const addInternal = internalMutation({
  args: {
    userId: v.id("users"),
    category: CATEGORY,
    title: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    const pk = goalPeriods(dayInZone(Date.now(), user?.timezone || "UTC"))[args.category];
    if (!args.title.trim()) throw Error("Enter a goal.");
    return ctx.db.insert("goals", {
      userId: args.userId,
      category: args.category,
      periodKey: pk,
      title: args.title.trim(),
      completed: false,
      createdAt: Date.now(),
    });
  },
});

// A single account-scoped list resolves old links as well as the current
// choices in project, study and practice editors. The text stays private.
export const forLinks = query({
  args: { userId: v.id("users"), day: v.string() },
  handler: async (ctx, { userId, day }) => {
    await requireOwner(ctx, userId);
    const periods = goalPeriods(day);
    const goals = await ctx.db
      .query("goals")
      .withIndex("by_user_category_period", (q) => q.eq("userId", userId))
      .collect();
    return goals
      .filter((g) => g.category !== "lifelong")
      .map((g) => ({
        _id: g._id,
        title: g.title,
        category: g.category,
        periodKey: g.periodKey,
        completed: g.completed,
        current: g.category !== "lifelong" && periods[g.category] === g.periodKey,
      }));
  },
});
