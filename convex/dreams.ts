import { titleField } from "../lib/practice";
import { requireOwner } from "./ownership";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const DREAM_CATEGORY = v.union(
  v.literal("financial"),
  v.literal("health"),
  v.literal("relationships"),
  v.literal("other"),
);

export const list = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return ctx.db
      .query("dreams")
      .withIndex("by_user_category", (q) => q.eq("userId", args.userId))
      .order("asc")
      .collect();
  },
});

export const add = mutation({
  args: { userId: v.id("users"), category: DREAM_CATEGORY, title: v.string() },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    return ctx.db.insert("dreams", {
      userId: args.userId,
      category: args.category,
      title: titleField(args.title),
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { dreamId: v.id("dreams"), expectedTitle: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const dream = await ctx.db.get(args.dreamId);
    if (!dream) return;
    await requireOwner(ctx, dream.userId);
    if (args.expectedTitle !== undefined && args.expectedTitle !== dream.title)
      throw Error("This vision has changed.");
    await ctx.db.delete(args.dreamId);
  },
});

export const updateTitle = mutation({
  args: {
    dreamId: v.id("dreams"),
    title: v.string(),
    category: v.optional(DREAM_CATEGORY),
    expectedTitle: v.optional(v.string()),
    expectedCategory: v.optional(DREAM_CATEGORY),
  },
  handler: async (ctx, args) => {
    const dream = await ctx.db.get(args.dreamId);
    if (!dream) throw Error("This vision is no longer available.");
    await requireOwner(ctx, dream.userId);
    if (
      (args.expectedTitle !== undefined && args.expectedTitle !== dream.title) ||
      (args.expectedCategory !== undefined && args.expectedCategory !== dream.category)
    )
      throw Error("This vision has changed.");
    await ctx.db.patch(args.dreamId, {
      title: titleField(args.title),
      category: args.category ?? dream.category,
    });
  },
});
