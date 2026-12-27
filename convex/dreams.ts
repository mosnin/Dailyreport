import { requireOwner } from "./ownership";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const DREAM_CATEGORY = v.union(
  v.literal("financial"),
  v.literal("health"),
  v.literal("relationships"),
  v.literal("other")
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
      title: args.title.trim(),
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { dreamId: v.id("dreams") },
  handler: async (ctx, args) => {
    const dream = await ctx.db.get(args.dreamId);
    if (!dream) return;
    await requireOwner(ctx, dream.userId);
    await ctx.db.delete(args.dreamId);
  },
});

export const updateTitle = mutation({
  args: { dreamId: v.id("dreams"), title: v.string() },
  handler: async (ctx, args) => {
    const dream = await ctx.db.get(args.dreamId);
    if (!dream) return;
    await requireOwner(ctx, dream.userId);
    await ctx.db.patch(args.dreamId, { title: args.title.trim() });
  },
});
