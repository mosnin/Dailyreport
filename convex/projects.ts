import { dayInZone, isDay, shiftDay } from "../lib/progress";
import { percent, revision, dateField, titleField } from "../lib/practice";
import { requireOwner, requireLinkedGoal } from "./ownership";
import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const list = query({
  args: { userId: v.id("users"), includeArchived: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const rows = await ctx.db
      .query("projects")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const filtered = args.includeArchived ? rows : rows.filter((r) => !r.archived);
    return filtered.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

export const get = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const project = await ctx.db.get(args.projectId);
    if (!project) return null;
    const user = await ctx.db.get(project.userId);
    if (!user || user.authId !== identity.subject) return null;
    const updates = await ctx.db
      .query("projectUpdates")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
    return {
      project,
      updates: updates.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt),
    };
  },
});

export const create = mutation({
  args: {
    userId: v.id("users"),
    title: v.string(),
    description: v.optional(v.string()),
    status: v.optional(v.string()),
    progress: v.optional(v.number()),
    linkedGoalId: v.optional(v.id("goals")),
    color: v.optional(v.string()),
    dueDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    await requireLinkedGoal(ctx, args.userId, args.linkedGoalId);
    const now = Date.now();
    return ctx.db.insert("projects", {
      userId: args.userId,
      title: titleField(args.title),
      description: args.description?.trim() || undefined,
      source: "manual",
      status: args.status ?? "active",
      progress: args.status === "done" ? 100 : percent(args.progress ?? 0),
      linkedGoalId: args.linkedGoalId,
      color: args.color,
      dueDate: dateField(args.dueDate),
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    projectId: v.id("projects"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    status: v.optional(v.string()),
    progress: v.optional(v.number()),
    linkedGoalId: v.optional(v.union(v.id("goals"), v.null())),
    expectedUpdatedAt: v.optional(v.number()),
    color: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    archived: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const project = await ctx.db.get(args.projectId);
    if (!project) throw Error("This entry is no longer available.");
    await requireOwner(ctx, project.userId);
    const { projectId, expectedUpdatedAt, linkedGoalId, title, description, dueDate, progress, ...fields } =
      args;
    const updatedAt = revision(project.updatedAt, expectedUpdatedAt);
    if (linkedGoalId !== project.linkedGoalId) await requireLinkedGoal(ctx, project.userId, linkedGoalId);
    if (progress !== undefined) percent(progress);
    const next = fields.status === "done" ? 100 : progress;
    await ctx.db.patch(projectId, {
      ...fields,
      updatedAt,
      ...(title !== undefined ? { title: titleField(title) } : {}),
      ...(dueDate !== undefined ? { dueDate: dateField(dueDate) } : {}),
      ...(description !== undefined ? { description: description.trim() || undefined } : {}),
      ...(linkedGoalId !== undefined ? { linkedGoalId: linkedGoalId ?? undefined } : {}),
      ...(next !== undefined ? { progress: next } : {}),
    });
  },
});

export const remove = mutation({
  args: { expectedUpdatedAt: v.optional(v.number()), projectId: v.id("projects") },
  handler: async (ctx, args) => {
    const project = await ctx.db.get(args.projectId);
    if (!project) return;
    await requireOwner(ctx, project.userId);
    revision(project.updatedAt, args.expectedUpdatedAt);
    const updates = await ctx.db
      .query("projectUpdates")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
    for (const u of updates) await ctx.db.delete(u._id);
    await ctx.db.delete(args.projectId);
  },
});

// Project progress report - log an update and advance project progress
export const addUpdate = mutation({
  args: {
    userId: v.id("users"),
    projectId: v.id("projects"),
    date: v.string(),
    progress: v.number(),
    hoursSpent: v.optional(v.number()),
    note: v.optional(v.string()),
    expectedUpdatedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== args.userId) throw new Error("Forbidden");
    const updatedAt = revision(project.updatedAt, args.expectedUpdatedAt);
    if (project.archived) throw Error("Restore the project to log progress.");
    if (!isDay(args.date)) throw Error("Choose a valid date.");
    percent(args.progress);
    if (
      args.hoursSpent != null &&
      (!Number.isFinite(args.hoursSpent) || args.hoursSpent < 0 || args.hoursSpent > 24)
    )
      throw Error("Enter between zero and 24 hours.");
    if (args.progress === project.progress && !args.note?.trim() && args.hoursSpent === undefined)
      throw Error("Log time, change the percentage or add a note.");
    const id = await ctx.db.insert("projectUpdates", {
      userId: args.userId,
      projectId: args.projectId,
      date: args.date,
      progress: args.progress,
      hoursSpent: args.hoursSpent,
      note: args.note?.trim() || undefined,
      createdAt: Date.now(),
    });
    await ctx.db.patch(args.projectId, {
      progress: args.progress,
      status:
        args.progress >= 100
          ? "done"
          : project.status === "done" || (project.status === "planning" && args.progress > 0)
            ? "active"
            : project.status,
      updatedAt,
    });
    return id;
  },
});

export const recentUpdates = query({
  args: { userId: v.id("users"), days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const days = Math.min(Math.max(1, Math.floor(args.days ?? 30)), 180);
    const through = dayInZone(Date.now(), user.timezone ?? "UTC");
    const cutoff = shiftDay(through, 1 - days);
    const rows = await ctx.db
      .query("projectUpdates")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).gte("date", cutoff).lte("date", through))
      .collect();
    return rows.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  },
});

// Only persist provider records while the verified connection is still active.
export const syncFromConnector = internalMutation({
  args: {
    userId: v.id("users"),
    source: v.union(v.literal("clickup"), v.literal("trello")),
    connectionId: v.string(),
    projects: v.array(
      v.object({
        externalId: v.string(),
        title: v.string(),
        description: v.optional(v.string()),
        status: v.optional(v.string()),
        progress: v.optional(v.number()),
        externalUrl: v.optional(v.string()),
        dueDate: v.optional(v.string()),
      }),
    ),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    const now = Date.now();
    const active = await ctx.db
      .query("integrations")
      .withIndex("by_user_platform", (q) => q.eq("userId", args.userId).eq("platform", args.source))
      .collect();
    if (!active.some((row) => row.connected && row.composioConnectionId === args.connectionId)) {
      throw Error("Connection expired.");
    }
    let created = 0;
    let updated = 0;
    for (const p of args.projects.slice(0, 100)) {
      const matches = await ctx.db
        .query("projects")
        .withIndex("by_user_external", (q) => q.eq("userId", args.userId).eq("externalId", p.externalId))
        .collect();
      const existing = matches.find((m) => m.source === args.source);
      if (existing) {
        await ctx.db.patch(existing._id, {
          title: p.title,
          // Status, progress, description and deadlines belong to the local plan.
          externalUrl: p.externalUrl,
          lastSynced: now,
          updatedAt: revision(existing.updatedAt),
        });
        updated++;
      } else {
        await ctx.db.insert("projects", {
          userId: args.userId,
          title: p.title,
          description: p.description,
          source: args.source,
          externalId: p.externalId,
          externalUrl: p.externalUrl,
          status: p.status ?? "active",
          progress: typeof p.progress === "number" ? p.progress : 0,
          dueDate: p.dueDate,
          lastSynced: now,
          createdAt: now,
          updatedAt: now,
        });
        created++;
      }
    }
    return { created, updated };
  },
});
