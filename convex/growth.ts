import { percent, revision, dateField, titleField } from "../lib/practice";
import { requireOwner, requireLinkedGoal } from "./ownership";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const TYPE = v.union(v.literal("skill"), v.literal("fear"));
const STATUS = v.union(v.literal("active"), v.literal("achieved"), v.literal("paused"));

export const list = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const rows = await ctx.db
      .query("growthItems")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const logs = await ctx.db
      .query("educationLogs")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const bySkill = new Map<
      string,
      { sessions: number; minutes: number; latest: string; latestDate: string; latestTime: number }
    >();
    for (const log of logs) {
      if (!log.linkedGrowthId) continue;
      const group = bySkill.get(log.linkedGrowthId) ?? {
        sessions: 0,
        minutes: 0,
        latest: "",
        latestDate: "",
        latestTime: 0,
      };
      group.sessions++;
      group.minutes += log.minutes;
      if (
        log.date > group.latestDate ||
        (log.date === group.latestDate && log.createdAt > group.latestTime)
      ) {
        group.latest = log._id;
        group.latestDate = log.date;
        group.latestTime = log.createdAt;
      }
      bySkill.set(log.linkedGrowthId, group);
    }
    return rows
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((row) => ({ ...row, practice: bySkill.get(row._id) ?? null }));
  },
});

export const add = mutation({
  args: {
    userId: v.id("users"),
    type: TYPE,
    title: v.string(),
    description: v.optional(v.string()),
    targetDate: v.optional(v.string()),
    linkedGoalId: v.optional(v.id("goals")),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    await requireLinkedGoal(ctx, args.userId, args.linkedGoalId);
    const now = Date.now();
    return ctx.db.insert("growthItems", {
      userId: args.userId,
      type: args.type,
      title: titleField(args.title),
      description: args.description?.trim() || undefined,
      status: "active",
      progress: 0,
      targetDate: dateField(args.targetDate),
      linkedGoalId: args.linkedGoalId,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("growthItems"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    progress: v.optional(v.number()),
    status: v.optional(STATUS),
    targetDate: v.optional(v.string()),
    linkedGoalId: v.optional(v.union(v.id("goals"), v.null())),
    expectedUpdatedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row) throw Error("This entry is no longer available.");
    await requireOwner(ctx, row.userId);
    const { id, expectedUpdatedAt, linkedGoalId, title, description, targetDate, progress, ...fields } = args;
    const updatedAt = revision(row.updatedAt, expectedUpdatedAt);
    if (linkedGoalId !== row.linkedGoalId) await requireLinkedGoal(ctx, row.userId, linkedGoalId);
    if (progress !== undefined) percent(progress);
    const next = fields.status === "achieved" ? 100 : progress;
    await ctx.db.patch(id, {
      ...fields,
      updatedAt,
      ...(title !== undefined ? { title: titleField(title) } : {}),
      ...(targetDate !== undefined ? { targetDate: dateField(targetDate) } : {}),
      ...(description !== undefined ? { description: description.trim() || undefined } : {}),
      ...(linkedGoalId !== undefined ? { linkedGoalId: linkedGoalId ?? undefined } : {}),
      ...(next !== undefined ? { progress: next } : {}),
    });
  },
});

export const remove = mutation({
  args: { expectedUpdatedAt: v.optional(v.number()), id: v.id("growthItems") },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row) return;
    await requireOwner(ctx, row.userId);
    revision(row.updatedAt, args.expectedUpdatedAt);
    await ctx.db.delete(args.id);
  },
});
