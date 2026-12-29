import { percent } from "../lib/practice";
import { dayInZone, isDay, shiftDay } from "../lib/progress";
import { requireOwner, requireLinkedGoal } from "./ownership";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const log = mutation({
  args: {
    userId: v.id("users"),
    date: v.string(),
    skill: v.string(),
    minutes: v.number(),
    topicId: v.optional(v.string()),
    saveId: v.optional(v.string()),
    whatLearned: v.optional(v.string()),
    mastery: v.optional(v.number()),
    linkedGoalId: v.optional(v.id("goals")),
    linkedGrowthId: v.optional(v.id("growthItems")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    if (!isDay(args.date) || !args.skill.trim()) throw Error("Choose a date and a subject.");
    if (!Number.isInteger(args.minutes) || args.minutes < 1 || args.minutes > 1440)
      throw Error("Enter between 1 and 1,440 minutes.");
    if (args.mastery !== undefined) percent(args.mastery);
    if (args.saveId !== undefined) {
      if (!/^[a-zA-Z0-9_-]{16,64}$/.test(args.saveId)) throw Error("Invalid study session identifier.");
      const existing = await ctx.db
        .query("educationLogs")
        .withIndex("by_user_save", q => q.eq("userId", args.userId).eq("saveId", args.saveId))
        .unique();
      if (existing) {
        // The lookup and insert run in one transaction. Only the same
        // answers can acknowledge an earlier write. Edits need a revision.
        const fields = ["date", "minutes", "topicId", "whatLearned", "notes", "linkedGoalId",
          "linkedGrowthId", "mastery"] as const;
        if (existing.skill !== args.skill.trim() || fields.some(key => args[key] !== existing[key]))
          throw Error("This session is already in the study log with different details.");
        return existing._id;
      }
    }
    await requireLinkedGoal(ctx, args.userId, args.linkedGoalId);
    if (args.linkedGrowthId && (await ctx.db.get("growthItems", args.linkedGrowthId))?.userId !== args.userId)
      throw Error("Choose a skill from this account.");
    if (args.topicId !== undefined) {
      if (!args.topicId.trim() || args.topicId.length > 128) throw Error("Invalid topic");
      validateReflection(args);
    }
    const { userId, ...rest } = args;
    return ctx.db.insert("educationLogs", {
      userId,
      ...rest,
      skill: args.skill.trim(),
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { id: v.id("educationLogs") },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row) return;
    await requireOwner(ctx, row.userId);
    await ctx.db.delete(args.id);
  },
});

export const getRecent = query({
  args: { userId: v.id("users"), days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const days = Math.max(1, Math.min(Math.floor(args.days ?? 90), 365));
    const through = dayInZone(Date.now(), user.timezone ?? "UTC");
    const cutoff = shiftDay(through, 1 - days);
    const rows = await ctx.db
      .query("educationLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).gte("date", cutoff).lte("date", through))
      .collect();
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  },
});

export const getForDate = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    return ctx.db
      .query("educationLogs")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId).eq("date", args.date))
      .collect();
  },
});

// Aggregated per-skill stats for the education domain page
export const getSkillSummary = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const rows = await ctx.db
      .query("educationLogs")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const map = new Map<
      string,
      {
        skill: string;
        totalMinutes: number;
        sessions: number;
        lastDate: string;
        rated: boolean;
        mastery: number;
      }
    >();
    for (const r of rows) {
      const key = r.skill.toLowerCase().trim();
      const ex = map.get(key) ?? {
        skill: r.skill,
        totalMinutes: 0,
        sessions: 0,
        lastDate: r.date,
        rated: false,
        mastery: 0,
      };
      ex.totalMinutes += r.minutes;
      ex.sessions += 1;
      if (r.date > ex.lastDate) ex.lastDate = r.date;
      if (typeof r.mastery === "number") {
        ex.rated = true;
        ex.mastery = Math.max(ex.mastery, r.mastery);
      }
      map.set(key, ex);
    }
    return Array.from(map.values()).sort((a, b) => b.totalMinutes - a.totalMinutes);
  },
});

function validateReflection(args: { minutes: number; whatLearned?: string; notes?: string }) {
  if (!Number.isInteger(args.minutes) || args.minutes < 1 || args.minutes > 1440)
    throw Error("Enter the number of minutes you studied");
  if (!args.whatLearned?.trim() || args.whatLearned.length > 6000 || (args.notes?.length ?? 0) > 600)
    throw Error("Check the length of your note or source");
}

// Notes are owned by the Reports profile. A topic identifier alone never
// grants read access. The independently signed assessment log stays intact.
export const notesForTopic = query({
  args: { userId: v.id("users"), topicId: v.string(), before: v.optional(v.number()) },
  handler: async (ctx, { userId, topicId, before }) => {
    await requireOwner(ctx, userId);
    const notes = await ctx.db
      .query("educationLogs")
      .withIndex("by_user_topic", (q) => {
        const range = q.eq("userId", userId).eq("topicId", topicId);
        return before === undefined ? range : range.lt("_creationTime", before);
      })
      .order("desc")
      .take(21);
    return { items: notes.slice(0, 20), more: notes.length > 20 };
  },
});

export const reviseNote = mutation({
  args: {
    id: v.id("educationLogs"),
    expected: v.number(),
    minutes: v.number(),
    whatLearned: v.string(),
    notes: v.string(),
  },
  handler: async (ctx, { id, expected, ...changes }) => {
    const record = await ctx.db.get("educationLogs", id);
    if (!record?.topicId) throw Error("Study note unavailable");
    await requireOwner(ctx, record.userId);
    if ((record.editedAt ?? record.createdAt) !== expected)
      throw Error("This note changed on another device. Reopen it before editing.");
    validateReflection(changes);
    await ctx.db.patch("educationLogs", id, { ...changes, editedAt: Math.max(Date.now(), expected + 1) });
  },
});

export const session = query({
  args: { userId: v.id("users"), entry: v.string() },
  handler: async (ctx, { userId, entry }) => {
    await requireOwner(ctx, userId);
    const id = ctx.db.normalizeId("educationLogs", entry);
    if (!id) return null;
    const record = await ctx.db.get("educationLogs", id);
    return record?.userId === userId ? record : null;
  },
});

// Attach notes to stable curriculum IDs after loading the signed learning record.
// Only previews of the three most recently written or revised entries leave this query.
export const notebook = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    await requireOwner(ctx, userId);
    const notes = await ctx.db
      .query("educationLogs")
      .withIndex("by_user_topic", (q) => q.eq("userId", userId).gt("topicId", ""))
      .collect();
    const topics = new Map<string, { topicId: string; count: number; latest: number }>();
    const time = (n: (typeof notes)[number]) => n.editedAt ?? n.createdAt;
    const recent: typeof notes = [];
    for (const note of notes) {
      if (!note.topicId) continue;
      const key = note.topicId;
      const entry = topics.get(key) ?? { topicId: key, count: 0, latest: 0 };
      entry.count++;
      entry.latest = Math.max(entry.latest, time(note));
      topics.set(key, entry);
      recent.push(note);
      recent.sort((a, b) => time(b) - time(a) || b._creationTime - a._creationTime);
      if (recent.length > 3) recent.pop();
    }
    const items = recent.map(({ _id, date, skill, topicId, whatLearned, minutes }) => ({
      id: _id,
      date,
      title: skill,
      topicId,
      minutes,
      snippet: Array.from((whatLearned ?? "").trim()).slice(0, 220).join(""),
    }));
    return { items, topics: [...topics.values()] };
  },
});
