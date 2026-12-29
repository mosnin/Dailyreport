import { isDay } from "../lib/progress";
import { requireOwner } from "./ownership";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const listByDate = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    return ctx.db
      .query("givingEntries")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .order("asc")
      .collect();
  },
});

export const listRecent = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    return ctx.db
      .query("givingEntries")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(300);
  },
});

export const add = mutation({
  args: { userId: v.id("users"), date: v.string(), text: v.string() },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    if (!isDay(args.date) || !args.text.trim()) throw Error("Add a date and some text.");
    return ctx.db.insert("givingEntries", {
      userId: args.userId,
      date: args.date,
      text: args.text,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("givingEntries"), expectedText: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) throw Error("Entry unavailable.");
    await requireOwner(ctx, item.userId);
    if (args.expectedText !== undefined && item.text !== args.expectedText)
      throw Error("The entry changed in another tab.");
    await ctx.db.delete(args.id);
  },
});

export const updateText = mutation({
  args: { id: v.id("givingEntries"), expectedText: v.optional(v.string()), text: v.string() },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) throw Error("Entry unavailable.");
    await requireOwner(ctx, item.userId);
    if (args.expectedText !== undefined && item.text !== args.expectedText)
      throw Error("The entry changed in another tab.");
    if (!args.text.trim()) throw Error("Add some text.");
    await ctx.db.patch(args.id, { text: args.text.trim() });
  },
});
