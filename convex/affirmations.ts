import { isDay } from "../lib/progress";
import { titleField } from "../lib/practice";
import { requireOwner } from "./ownership";
import { mutation, query, internalMutation } from "./_generated/server";
import { v } from "convex/values";

export const list = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];

    return ctx.db
      .query("affirmations")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("asc")
      .collect();
  },
});

export const add = mutation({
  args: {
    userId: v.id("users"),
    text: v.string(),
    source: v.union(v.literal("manual"), v.literal("ai"), v.literal("saved")),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    return ctx.db.insert("affirmations", {
      userId: args.userId,
      text: titleField(args.text),
      source: args.source,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("affirmations"), expectedText: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) return;
    await requireOwner(ctx, item.userId);
    if (args.expectedText !== undefined && args.expectedText !== item.text)
      throw Error("This affirmation changed in another session.");
    await ctx.db.delete(args.id);
  },
});

export const internalAdd = internalMutation({
  args: {
    userId: v.id("users"),
    text: v.string(),
    source: v.union(v.literal("manual"), v.literal("ai"), v.literal("saved")),
  },
  handler: async (ctx, args) => {
    return ctx.db.insert("affirmations", {
      userId: args.userId,
      text: args.text,
      source: args.source,
      createdAt: Date.now(),
    });
  },
});

export const getTodaySession = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return ctx.db
      .query("affirmationSessions")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique();
  },
});

export const recordRound = mutation({
  args: { userId: v.id("users"), date: v.string(), expectedRounds: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) throw new Error("Unauthorized");
    const existing = await ctx.db
      .query("affirmationSessions")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique();
    if (!isDay(args.date)) throw Error("Choose a date.");
    if (args.expectedRounds !== undefined) {
      // A retry after an interrupted response cannot advance a second round.
      if ((existing?.rounds ?? 0) > args.expectedRounds) return;
      if ((existing?.rounds ?? 0) !== args.expectedRounds)
        throw Error("Check your round count and try again.");
    }
    if (existing) {
      await ctx.db.patch(existing._id, { rounds: existing.rounds + 1 });
    } else {
      await ctx.db.insert("affirmationSessions", {
        userId: args.userId,
        date: args.date,
        rounds: 1,
      });
    }
  },
});

export const updateText = mutation({
  args: { id: v.id("affirmations"), text: v.string(), expectedText: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) return;
    await requireOwner(ctx, item.userId);
    if (args.expectedText !== undefined && args.expectedText !== item.text)
      throw Error("This affirmation changed in another session.");
    await ctx.db.patch(args.id, { text: titleField(args.text) });
  },
});

export const pin = mutation({
  args: { id: v.id("affirmations"), pinned: v.boolean() },
  handler: async (ctx, { id, pinned }) => {
    const item = await ctx.db.get(id);
    if (!item) throw Error("Affirmation unavailable.");
    await requireOwner(ctx, item.userId);
    await ctx.db.patch(id, { pinned });
  },
});

export const updateSource = mutation({
  args: {
    id: v.id("affirmations"),
    source: v.union(v.literal("manual"), v.literal("ai"), v.literal("saved")),
  },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) return;
    await requireOwner(ctx, item.userId);
    await ctx.db.patch(args.id, { source: args.source });
  },
});

export const wasGeneratedToday = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return false;

    const today = new Date().toISOString().split("T")[0];
    const usage = await ctx.db
      .query("rateLimitUsage")
      .withIndex("by_user_action_date", (q) =>
        q.eq("userId", args.userId).eq("action", "affirmations").eq("date", today),
      )
      .unique();
    return (usage?.count ?? 0) > 0;
  },
});
