import { checkInPatch } from "../lib/metrics";
import { dayInZone, isDay, shiftDay } from "../lib/progress";
import { requireOwner } from "./ownership";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const FIELDS = {
  sleepHours: v.optional(v.number()),
  energy: v.optional(v.number()),
  mood: v.optional(v.number()),
  stress: v.optional(v.number()),
  exerciseMinutes: v.optional(v.number()),
  exerciseType: v.optional(v.string()),
  nutrition: v.optional(v.number()),
  water: v.optional(v.number()),
  weight: v.optional(v.number()),
  gratitude: v.optional(v.string()),
  win: v.optional(v.string()),
  notes: v.optional(v.string()),
};

export const upsert = mutation({
  args: {
    userId: v.id("users"),
    date: v.string(),
    ...FIELDS,
    expected: v.optional(v.object(FIELDS)),
    clear: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    const { userId, date, expected, clear, ...fields } = args;
    const existing = await ctx.db
      .query("healthLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", userId).eq("date", date))
      .unique();
    const patch = checkInPatch(date, FIELDS, existing, fields, clear, expected);
    if (existing) {
      await ctx.db.patch(existing._id, patch);
      return existing._id;
    }
    return ctx.db.insert("healthLogs", { userId, date, ...patch, createdAt: Date.now() });
  },
});

export const getForDate = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;
    return ctx.db
      .query("healthLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .unique();
  },
});

export const getRecent = query({
  args: { userId: v.id("users"), days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const days = Math.max(1, Math.min(Math.floor(args.days ?? 60), 365));
    const through = dayInZone(Date.now(), user.timezone ?? "UTC");
    const cutoff = shiftDay(through, 1 - days);
    const rows = await ctx.db
      .query("healthLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).gte("date", cutoff).lte("date", through))
      .collect();
    return rows.filter((r) => isDay(r.date)).sort((a, b) => a.date.localeCompare(b.date));
  },
});
